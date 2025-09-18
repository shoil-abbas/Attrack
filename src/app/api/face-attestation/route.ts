import { NextResponse } from 'next/server';
import { z } from 'zod';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import admin from 'firebase-admin';
import { createSign, createHash } from 'crypto';

import firebaseAdmin from '@/lib/firebase-admin';

// In-memory nonce store (for simplicity). In production, use Redis or a database.
const nonceStore = new Map<string, { timestamp: number }>();

async function getAttendanceAttestationCollection() {
    const client = await clientPromise;
    const db = client.db("attendance-app");
    return db.collection('attendance_attestations');
}

const validateFaceAttestationSchema = z.object({
  classId: z.string(),
  nonce: z.string(),
  timestamp: z.number(),
  face_pass: z.boolean(),
  face_score: z.number().min(0).max(1),
  device_attestation: z.string().optional(),
});

export async function POST(request: Request) {
    try {
        const authorization = request.headers.get('Authorization');
        if (!authorization?.startsWith('Bearer ')) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        const idToken = authorization.split('Bearer ')[1];
        
        let decodedToken;
        try {
            decodedToken = await firebaseAdmin.auth().verifyIdToken(idToken);
        } catch (error) {
            return NextResponse.json({ error: 'Invalid ID token' }, { status: 403 });
        }
        const uid = decodedToken.uid;
        
        const body = await request.json();
        const payload = validateFaceAttestationSchema.parse(body);

        // 1. Verify Nonce
        const NONCE_TTL_MS = parseInt(process.env.NONCE_TTL_MS || '300000', 10);
        if (!nonceStore.has(payload.nonce) || (Date.now() - nonceStore.get(payload.nonce)!.timestamp > NONCE_TTL_MS)) {
            return NextResponse.json({ error: 'Invalid or expired nonce' }, { status: 400 });
        }
        nonceStore.delete(payload.nonce); // Nonce can only be used once

        // 2. (Optional) Verify device attestation
        if (payload.device_attestation) {
            // Placeholder for device attestation signature verification
            // const isValidDevice = verifyDeviceSignature(payload.device_attestation, process.env.DEVICE_ATTESTATION_PUBLIC_KEY);
            // if (!isValidDevice) {
            //     return NextResponse.json({ error: 'Invalid device attestation' }, { status: 403 });
            // }
        }
        
        // 3. Create and store attendance document
        const attendanceRecord = {
            studentId: new ObjectId(uid),
            classId: new ObjectId(payload.classId),
            timestamp: new Date(payload.timestamp),
            method: 'face',
            face_pass: payload.face_pass,
            face_score: payload.face_score,
            createdAt: new Date(),
        };

        // 4. Create signed attestation
        const attestationPayload = JSON.stringify(attendanceRecord);
        const attestationHash = createHash('sha256').update(attestationPayload).digest('hex');
        
        const privateKey = process.env.ATTESTATION_PRIVATE_KEY;
        if (!privateKey) {
            throw new Error('ATTESTATION_PRIVATE_KEY is not set.');
        }

        const sign = createSign('RSA-SHA256');
        sign.update(attestationHash);
        sign.end();
        const signature = sign.sign(privateKey, 'hex');

        const finalAttestation = {
            ...attendanceRecord,
            attestationHash,
            attestationSigner: 'server', // Indicates server-signed
        };

        const attestationsCollection = await getAttendanceAttestationCollection();
        await attestationsCollection.insertOne(finalAttestation);

        return NextResponse.json({
            attestationHash,
            signature,
        });

    } catch (e) {
        if (e instanceof z.ZodError) {
            return NextResponse.json({ error: 'Invalid input', details: e.errors }, { status: 400 });
        }
        console.error('Face Attestation Error:', e);
        const errorMessage = e instanceof Error ? e.message : 'An unknown error occurred';
        return NextResponse.json({ error: 'Error processing attestation', details: errorMessage }, { status: 500 });
    }
}
