import { NextResponse } from 'next/server';
import { z } from 'zod';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';
import admin from '@/lib/firebase-admin';

async function getUsersCollection() {
    const client = await clientPromise;
    const db = client.db("attendance-app");
    return db.collection('users');
}

const enrollFaceSchema = z.object({
  faceEnrollmentHash: z.string().min(1, 'Face enrollment hash is required.'),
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
        decodedToken = await admin.auth().verifyIdToken(idToken);
    } catch (error) {
        return NextResponse.json({ error: 'Invalid ID token' }, { status: 403 });
    }
    const uid = decodedToken.uid;

    const body = await request.json();
    const { faceEnrollmentHash } = enrollFaceSchema.parse(body);

    const usersCollection = await getUsersCollection();
    const user = await usersCollection.findOne({ id: uid }); // Find user by Firebase UID ('id' field)

    if (!user) {
        return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    
    if (!user.consent?.face) {
        return NextResponse.json({ error: 'Face enrollment consent not given.' }, { status: 403 });
    }
    
    const userObjectId = new ObjectId(user._id);
    const result = await usersCollection.updateOne(
        { _id: userObjectId },
        { 
            $set: { 
                faceEnrollmentHash: faceEnrollmentHash,
                faceEnrollmentVersion: (user.faceEnrollmentVersion || 0) + 1,
            },
            $addToSet: {
                deviceHashes: 'some-device-hash' // In a real app, this would be a hash of device identifiers
            }
        }
    );

    if (result.modifiedCount === 0) {
        throw new Error('Failed to update user enrollment');
    }

    return NextResponse.json({ success: true });

  } catch (e) {
    if (e instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid input', details: e.errors }, { status: 400 });
    }
    console.error('Face Enrollment Error:', e);
    const errorMessage = e instanceof Error ? e.message : 'An unknown error occurred';
    return NextResponse.json({ error: 'Error processing enrollment', details: errorMessage }, { status: 500 });
  }
}
