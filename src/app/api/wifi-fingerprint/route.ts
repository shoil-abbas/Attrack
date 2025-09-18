import { NextResponse } from 'next/server';
import { z } from 'zod';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import firebaseAdmin from '@/lib/firebase-admin';
import type { WifiFingerprint } from '@/lib/mock-data';

async function getClassesCollection() {
    const client = await clientPromise;
    const db = client.db("attendance-app");
    return db.collection('classes');
}

const fingerprintUploadSchema = z.object({
  classId: z.string(),
  apList: z.array(z.string()),
  fingerprints: z.array(z.object({
    pointId: z.string(),
    avgReadings: z.record(z.number()),
    samplesCount: z.number(),
  })),
  maxDistance: z.number().optional().default(100),
});

export async function POST(request: Request) {
    try {
        // In a real app, you would add strict role-based access control here
        // to ensure only admins can call this endpoint.
        const authorization = request.headers.get('Authorization');
        if (!authorization?.startsWith('Bearer ')) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        const idToken = authorization.split('Bearer ')[1];
        
        try {
            const decodedToken = await firebaseAdmin.auth().verifyIdToken(idToken);
            // Example of role check (assumes 'admin' role is set in custom claims)
            // if (decodedToken.role !== 'admin') {
            //     return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
            // }
        } catch (error) {
            return NextResponse.json({ error: 'Invalid ID token' }, { status: 403 });
        }
        
        const body = await request.json();
        const payload = fingerprintUploadSchema.parse(body);

        const classesCollection = await getClassesCollection();
        
        const result = await classesCollection.updateOne(
            { _id: new ObjectId(payload.classId) },
            { 
                $set: {
                    'wifiFingerprint.apList': payload.apList,
                    'wifiFingerprint.fingerprints': payload.fingerprints,
                    'wifiFingerprint.maxDistance': payload.maxDistance,
                    'wifiFingerprint.fingerprintVersion': (new Date()).toISOString(),
                }
            }
        );

        if (result.modifiedCount === 0) {
            return NextResponse.json({ error: 'Class not found or fingerprint not updated' }, { status: 404 });
        }

        return NextResponse.json({ success: true });

    } catch (e) {
        if (e instanceof z.ZodError) {
            return NextResponse.json({ error: 'Invalid input', details: e.errors }, { status: 400 });
        }
        console.error('Wi-Fi Fingerprint Upload Error:', e);
        const errorMessage = e instanceof Error ? e.message : 'An unknown error occurred';
        return NextResponse.json({ error: 'Error processing request', details: errorMessage }, { status: 500 });
    }
}
