
'use server';

import { NextResponse } from 'next/server';
import { z } from 'zod';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import { createSign, createHash } from 'crypto';
import firebaseAdmin from '@/lib/firebase-admin';
import type { Class } from '@/lib/mock-data';

// --- Configuration ---
const K_NEAREST = parseInt(process.env.WIFI_K || '3', 10);
const MISSING_RSSI = -100;
const DEFAULT_ACCURACY_FALLBACK_M = 10;

// --- Zod Schemas for Input Validation ---
const faceValidationSchema = z.object({
    face_pass: z.boolean(),
    face_score: z.number().min(0).max(1),
    device_attestation: z.string().optional(),
});

const geoValidationSchema = z.object({
    lat: z.number(),
    lng: z.number(),
    accuracy: z.number(),
});

const wifiReadingSchema = z.object({
    bssid: z.string(),
    rssi: z.number(),
});

const attendanceValidationSchema = z.object({
  classId: z.string(),
  nonce: z.string(),
  timestamp: z.number(),
  face: faceValidationSchema,
  geo: geoValidationSchema,
  readings: z.array(wifiReadingSchema),
  deviceHash: z.string().optional(),
});


// --- Database Helpers ---
async function getDbCollections() {
    const client = await clientPromise;
    const db = client.db("attendance-app");
    return {
        attendanceAttestations: db.collection('attendance_attestations'),
        classes: db.collection('classes'),
        nonces: db.collection('nonces'),
        users: db.collection('users'),
    };
}


// --- Validation Logic ---

/**
 * Verifies a nonce is valid, unused, and within its TTL. Marks it as used.
 */
async function verifyAndUseNonce(nonce: string) {
    const { nonces } = await getDbCollections();
    const nonceDoc = await nonces.findOne({ nonce });

    if (!nonceDoc) throw new Error('Nonce not found.');
    if (nonceDoc.used) throw new Error('Nonce already used.');
    if (new Date() > nonceDoc.expiresAt) throw new Error('Nonce expired.');

    await nonces.updateOne({ _id: nonceDoc._id }, { $set: { used: true } });
}

/**
 * Calculates the distance between two GPS coordinates using the Haversine formula.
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
    return R * c;
}

/**
 * Validates student's location against class geofence.
 */
function validateGeofence(payloadGeo: z.infer<typeof geoValidationSchema>, classInfo: Class) {
    if (!classInfo.geofence) {
        return { geo_pass: false, geo_fail_reason: 'Geofence not configured for this class.' };
    }
    const distance = haversineDistance(payloadGeo.lat, payloadGeo.lng, classInfo.geofence.lat, classInfo.geofence.lng);
    const accuracyTolerance = Math.max(payloadGeo.accuracy, DEFAULT_ACCURACY_FALLBACK_M);

    const geo_pass = distance <= (classInfo.geofence.radiusMeters + accuracyTolerance);
    let geo_fail_reason: string | undefined;

    if (payloadGeo.accuracy > 60) {
        geo_fail_reason = "Poor device accuracy (>60m).";
    } else if (!geo_pass) {
        geo_fail_reason = `Outside of geofence by ${Math.round(distance - classInfo.geofence.radiusMeters)}m.`;
    }
    return { geo_pass, geo_distance: distance, geo_fail_reason };
}

/**
 * Creates an ordered RSSI vector from a readings map based on a master AP list.
 */
function createRssiVector(readingsMap: Map<string, number>, apList: string[]): number[] {
    return apList.map(bssid => readingsMap.get(bssid) || MISSING_RSSI);
}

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
 * Computes a Wi-Fi score based on the student's scan vs. stored fingerprints.
 */
function computeWifiScore(readings: { bssid: string, rssi: number }[], classInfo: Class) {
    if (!classInfo.wifiFingerprint || classInfo.wifiFingerprint.fingerprints.length === 0) {
        return { wifi_score: 0, wifi_fail_reason: 'Class not calibrated for Wi-Fi attendance.' };
    }
    const { apList, fingerprints, maxDistance = 100 } = classInfo.wifiFingerprint;

    const studentReadingsMap = new Map(readings.map(r => [r.bssid, r.rssi]));
    const studentVector = createRssiVector(studentReadingsMap, apList);

    const distances = fingerprints.map(fp => {
        const fpReadingsMap = new Map(Object.entries(fp.avgReadings));
        const fpVector = createRssiVector(fpReadingsMap, apList);
        return { pointId: fp.pointId, distance: euclideanDistance(studentVector, fpVector) };
    });

    distances.sort((a, b) => a.distance - b.distance);
    
    const nearestNeighbors = distances.slice(0, K_NEAREST);
    const avgDistance = nearestNeighbors.reduce((sum, d) => sum + d.distance, 0) / nearestNeighbors.length;
    
    const wifi_score = 1 - Math.min(avgDistance, maxDistance) / maxDistance;
    return { wifi_score, wifi_avg_distance: avgDistance, wifi_nearest_neighbors: nearestNeighbors };
}

/**
 * Applies the final policy to determine attendance status.
 */
function applyPolicy(face_pass: boolean, face_score: number, geo_pass: boolean, wifi_score: number) {
    const face_ok = face_pass && face_score >= 0.8;
    const geo_ok = geo_pass;
    
    if (face_ok && (wifi_score >= 0.6 || geo_ok)) {
        return 'present';
    } else if (wifi_score >= 0.75 && geo_ok) {
        return 'flagged';
    } else {
        return 'absent';
    }
}


// --- Main API Endpoint ---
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
        const payload = attendanceValidationSchema.parse(body);

        await verifyAndUseNonce(payload.nonce);
        
        const { classes, users, attendanceAttestations } = await getDbCollections();
        
        const [classInfo, userInfo] = await Promise.all([
            classes.findOne({ id: payload.classId }), // Match by string 'id' field
            users.findOne({ id: uid }), // Find user by Firebase UID ('id' field)
        ]);

        if (!classInfo) {
            return NextResponse.json({ error: 'Class not found.' }, { status: 404 });
        }
         if (!userInfo) {
            return NextResponse.json({ error: 'User not found.' }, { status: 404 });
        }
        
        if (payload.deviceHash && userInfo._id) {
          const userObjectId = new ObjectId(userInfo._id);
          if (!userInfo.deviceHashes?.includes(payload.deviceHash)) {
              await users.updateOne({_id: userObjectId}, {$addToSet: {deviceHashes: payload.deviceHash}});
          }
        }

        // --- Run all validations ---
        const { face_pass, face_score } = payload.face;
        const { geo_pass, geo_distance, geo_fail_reason } = validateGeofence(payload.geo, classInfo);
        const { wifi_score, wifi_avg_distance, wifi_nearest_neighbors } = computeWifiScore(payload.readings, classInfo);
        
        // --- Apply Policy ---
        const finalStatus = applyPolicy(face_pass, face_score, geo_pass, wifi_score);

        // --- Create and Store Attestation ---
        const attendanceRecord = {
            studentId: userInfo._id, // Store user's MongoDB ObjectId
            classId: new ObjectId(classInfo._id),
            timestamp: new Date(payload.timestamp),
            status: finalStatus,
            face_pass,
            face_score,
            geo_pass,
            geo_distance,
            geo_fail_reason,
            wifi_score: wifi_score,
            wifi_avg_distance,
            wifi_nearest_neighbors,
            deviceHash: payload.deviceHash,
            createdAt: new Date(),
        };

        const attestationPayload = JSON.stringify(attendanceRecord);
        const attestationHash = createHash('sha256').update(attestationPayload).digest('hex');
        
        const privateKey = process.env.ATTESTATION_PRIVATE_KEY;
        if (!privateKey) throw new Error('ATTESTATION_PRIVATE_KEY is not set.');

        const sign = createSign('RSA-SHA256');
        sign.update(attestationHash);
        sign.end();
        const signature = sign.sign(privateKey, 'hex');

        await attendanceAttestations.insertOne({ ...attendanceRecord, attestationHash, signature });

        return NextResponse.json({
            status: finalStatus,
            wifi_score,
            face_score,
            geo_distance,
            attestationHash,
            signature,
        });

    } catch (e) {
        if (e instanceof z.ZodError) {
            return NextResponse.json({ error: 'Invalid input', details: e.errors }, { status: 400 });
        }
        console.error('Unified Attestation Error:', e);
        const errorMessage = e instanceof Error ? e.message : 'An unknown error occurred';
        return NextResponse.json({ error: 'Error processing attestation', details: errorMessage }, { status: 500 });
    }
}
