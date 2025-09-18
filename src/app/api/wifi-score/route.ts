import { NextResponse } from 'next/server';
import { z } from 'zod';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { createSign, createHash } from 'crypto';
import firebaseAdmin from '@/lib/firebase-admin';
import type { Class } from '@/lib/mock-data';

const K_NEAREST = 3;
const MISSING_RSSI = -100;

// In-memory nonce store (for simplicity). In production, use Redis or a database.
const nonceStore = new Map<string, { timestamp: number }>();
const NONCE_TTL_MS = parseInt(process.env.NONCE_TTL_MS || '300000', 10);

async function getDbCollections() {
    const client = await clientPromise;
    const db = client.db("attendance-app");
    const attendanceAttestations = db.collection('attendance_attestations');
    const classes = db.collection<Class>('classes');
    return { attendanceAttestations, classes };
}

const wifiScoreRequestSchema = z.object({
  classId: z.string(),
  nonce: z.string(),
  timestamp: z.number(),
  readings: z.array(z.object({
      bssid: z.string(),
      rssi: z.number(),
  }))
});

/**
 * Calculates the Euclidean distance between two RSSI vectors.
 */
function euclideanDistance(vec1: number[], vec2: number[]): number {
    let sum = 0;
    for (let i = 0; i < vec1.length; i++) {
        sum += (vec1[i] - vec2[i]) ** 2;
    }
    return Math.sqrt(sum);
}

/**
 * Creates an ordered RSSI vector from a readings map based on a master AP list.
 */
function createRssiVector(readingsMap: Map<string, number>, apList: string[]): number[] {
    return apList.map(bssid => readingsMap.get(bssid) || MISSING_RSSI);
}

export async function POST(request: Request) {
    try {
        const authorization = request.headers.get('Authorization');
        if (!authorization?.startsWith('Bearer ')) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        const idToken = authorization.split('Bearer ')[1];
        
        const decodedToken = await firebaseAdmin.auth().verifyIdToken(idToken);
        const uid = decodedToken.uid;
        
        const body = await request.json();
        const payload = wifiScoreRequestSchema.parse(body);

        // 1. Verify Nonce
        if (!nonceStore.has(payload.nonce) || (Date.now() - nonceStore.get(payload.nonce)!.timestamp > NONCE_TTL_MS)) {
            return NextResponse.json({ error: 'Invalid or expired nonce' }, { status: 400 });
        }
        nonceStore.delete(payload.nonce);

        // 2. Fetch class Wi-Fi fingerprint details
        const { classes, attendanceAttestations } = await getDbCollections();
        const classInfo = await classes.findOne({ _id: new ObjectId(payload.classId) });
        
        if (!classInfo || !classInfo.wifiFingerprint || classInfo.wifiFingerprint.fingerprints.length === 0) {
            return NextResponse.json({ error: 'Class not found or not calibrated for Wi-Fi attendance' }, { status: 404 });
        }
        const { apList, fingerprints, maxDistance = 100 } = classInfo.wifiFingerprint;

        // 3. Compute Wi-Fi Score
        const studentReadingsMap = new Map(payload.readings.map(r => [r.bssid, r.rssi]));
        const studentVector = createRssiVector(studentReadingsMap, apList);

        const distances = fingerprints.map(fp => {
            const fpReadingsMap = new Map(Object.entries(fp.avgReadings));
            const fpVector = createRssiVector(fpReadingsMap, apList);
            return { pointId: fp.pointId, distance: euclideanDistance(studentVector, fpVector) };
        });

        distances.sort((a, b) => a.distance - b.distance);
        
        const nearestNeighbors = distances.slice(0, K_NEAREST);
        const avgDistance = nearestNeighbors.reduce((sum, d) => sum + d.distance, 0) / nearestNeighbors.length;
        
        // Score is 1 for a perfect match (0 distance), decreasing as distance grows.
        const wifi_score = 1 - Math.min(avgDistance, maxDistance) / maxDistance;

        // 4. Create and store attendance document
        const attendanceRecord = {
            studentId: new ObjectId(uid),
            classId: new ObjectId(payload.classId),
            timestamp: new Date(payload.timestamp),
            method: 'wifi',
            wifi_score: wifi_score,
            wifi_avg_distance: avgDistance,
            wifi_nearest_neighbors: nearestNeighbors,
            createdAt: new Date(),
        };

        // 5. Create signed attestation
        const attestationPayload = JSON.stringify(attendanceRecord);
        const attestationHash = createHash('sha256').update(attestationPayload).digest('hex');
        
        const privateKey = process.env.ATTESTATION_PRIVATE_KEY;
        if (!privateKey) throw new Error('ATTESTATION_PRIVATE_KEY is not set.');

        const sign = createSign('RSA-SHA256');
        sign.update(attestationHash);
        sign.end();
        const signature = sign.sign(privateKey, 'hex');

        await attendanceAttestations.insertOne({ ...attendanceRecord, attestationHash, attestationSigner: 'server' });

        return NextResponse.json({ wifi_score, wifi_avg_distance, attestationHash, signature });

    } catch (e) {
        if (e instanceof z.ZodError) {
            return NextResponse.json({ error: 'Invalid input', details: e.errors }, { status: 400 });
        }
        console.error('Wi-Fi Score Error:', e);
        const errorMessage = e instanceof Error ? e.message : 'An unknown error occurred';
        return NextResponse.json({ error: 'Error processing request', details: errorMessage }, { status: 500 });
    }
}
