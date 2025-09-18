
'use server';

import { NextResponse } from 'next/server';
import { randomBytes } from 'crypto';
import clientPromise from '@/lib/mongodb';
import firebaseAdmin from '@/lib/firebase-admin';

const NONCE_TTL_MS = parseInt(process.env.NONCE_TTL_MS || '300000', 10);

async function getNonceCollection() {
    const client = await clientPromise;
    const db = client.db("attendance-app");
    return db.collection('nonces');
}

export async function GET(request: Request) {
    try {
        const authorization = request.headers.get('Authorization');
        if (!authorization?.startsWith('Bearer ')) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        const idToken = authorization.split('Bearer ')[1];

        await firebaseAdmin.auth().verifyIdToken(idToken);

        const nonce = randomBytes(16).toString('hex');
        const expiresAt = new Date(Date.now() + NONCE_TTL_MS);

        const noncesCollection = await getNonceCollection();
        await noncesCollection.insertOne({
            nonce,
            expiresAt,
            used: false,
        });

        return NextResponse.json({ nonce, ttl: NONCE_TTL_MS });

    } catch (e) {
        console.error('Nonce Generation Error:', e);
        const errorMessage = e instanceof Error ? e.message : 'An unknown error occurred';
        return NextResponse.json({ error: 'Error generating nonce', details: errorMessage }, { status: 500 });
    }
}
