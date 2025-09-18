import { NextResponse } from 'next/server';
import { z } from 'zod';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { createSign, createHash } from 'crypto';
import firebaseAdmin from '@/lib/firebase-admin';
import type { Class } from '@/lib/mock-data';

// In-memory nonce store (for simplicity). In production, use Redis or a database.
const nonceStore = new Map<string, { timestamp: number }>();
const NONCE_TTL_MS = parseInt(process.env.NONCE_TTL_MS || '300000', 10);
const DEFAULT_ACCURACY_FALLBACK_M = 10;

async function getDbCollections() {
    const client = await clientPromise;
    const db = client.db("attendance-app");
    const attendanceAttestations = db.collection('attendance_attestations');
    const classes = db.collection<Class>('classes');
    return { attendanceAttestations, classes };
}

const validateGeoSchema = z.object({
  classId: z.string(),
  nonce: z.string(),
  timestamp: z.number(),
  lat: z.number(),
  lng: z.number(),
  accuracy: z.number(), // Accuracy of the location in meters
});

/**
 * Calculates the distance between two GPS coordinates using the Haversine formula.
 * @param lat1 Latitude of the first point
 * @param lon1 Longitude of the first point
 * @param lat2 Latitude of the second point
 * @param lon2 Longitude of the second point
 * @returns The distance in meters
 */
function haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371e3; // Earth's radius in meters
    const phi1 = lat1 * Math.PI / 180;
    const phi2 = lat2 * Math.PI / 180;
    const deltaPhi = (lat2 - lat1) * Math.PI / 180;
    const deltaLambda = (lon2 - lon1) * Math.PI / 180;

    const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
              Math.cos(phi1) * Math.cos(phi2) *
              Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c; // in meters
}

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
        const payload = validateGeoSchema.parse(body);

        // 1. Verify Nonce
        if (!nonceStore.has(payload.nonce) || (Date.now() - nonceStore.get(payload.nonce)!.timestamp > NONCE_TTL_MS)) {
            return NextResponse.json({ error: 'Invalid or expired nonce' }, { status: 400 });
        }
        nonceStore.delete(payload.nonce); // Nonce can only be used once

        // 2. Fetch class geofence details
        const { classes, attendanceAttestations } = await getDbCollections();
        const classInfo = await classes.findOne({ _id: new ObjectId(payload.classId) });
        
        if (!classInfo || !classInfo.geofence) {
            return NextResponse.json({ error: 'Class not found or geofence not configured' }, { status: 404 });
        }

        // 3. Perform Geofence validation
        const distance = haversineDistance(payload.lat, payload.lng, classInfo.geofence.lat, classInfo.geofence.lng);
        const accuracyTolerance = Math.max(payload.accuracy, DEFAULT_ACCURACY_FALLBACK_M);

        const geo_pass = distance <= (classInfo.geofence.radiusMeters + accuracyTolerance);
        let geo_fail_reason: string | undefined;

        if (payload.accuracy > 60) {
            // geo_pass = false; // Optionally force fail
            geo_fail_reason = "Poor device accuracy (>60m).";
        } else if (!geo_pass) {
            geo_fail_reason = `Outside of geofence by ${Math.round(distance - classInfo.geofence.radiusMeters)}m.`;
        }

        // 4. Create and store attendance document
        const attendanceRecord = {
            studentId: new ObjectId(uid),
            classId: new ObjectId(payload.classId),
            timestamp: new Date(payload.timestamp),
            method: 'geo',
            geo_pass,
            geo_distance: distance,
            geo_accuracy: payload.accuracy,
            geo_fail_reason,
            createdAt: new Date(),
        };

        // 5. Create signed attestation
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
            attestationSigner: 'server',
        };

        await attendanceAttestations.insertOne(finalAttestation);

        return NextResponse.json({
            attestationHash,
            signature,
            geo_pass,
            geo_fail_reason
        });

    } catch (e) {
        if (e instanceof z.ZodError) {
            return NextResponse.json({ error: 'Invalid input', details: e.errors }, { status: 400 });
        }
        console.error('Geo Attestation Error:', e);
        const errorMessage = e instanceof Error ? e.message : 'An unknown error occurred';
        return NextResponse.json({ error: 'Error processing attestation', details: errorMessage }, { status: 500 });
    }
}
