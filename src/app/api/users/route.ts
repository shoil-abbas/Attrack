
import { NextResponse } from 'next/server';
import clientPromise from '@/lib/mongodb';
import { students, teachers } from '@/lib/mock-data';
import { z } from 'zod';

async function getUsersCollection() {
    const client = await clientPromise;
    const db = client.db("attendance-app");
    return db.collection('users');
}

async function seedData() {
    const usersCollection = await getUsersCollection();
    const count = await usersCollection.countDocuments();
    if (count === 0) {
      const allUsers = [
        ...teachers.map(t => ({...t, role: 'Teacher'})),
        ...students.map(s => ({...s, role: 'Student'})),
      ];
      await usersCollection.insertMany(allUsers);
    }
}


export async function GET() {
  try {
    const usersCollection = await getUsersCollection();
    
    // Seed data if collection is empty and wait for it to finish
    const count = await usersCollection.countDocuments();
    if (count === 0) {
      await seedData();
    }

    const allUsers = await usersCollection.find({}).toArray();
    return NextResponse.json(allUsers);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: 'Error fetching users' }, { status: 500 });
  }
}

const addUserSchema = z.object({
    name: z.string().min(2),
    role: z.enum(["Student", "Teacher"]),
});


export async function POST(request: Request) {
    try {
        const body = await request.json();
        const { name, role } = addUserSchema.parse(body);

        const usersCollection = await getUsersCollection();

        const newUser = {
            id: `${role.toLowerCase().charAt(0)}${Date.now()}`,
            name,
            role,
        };

        const result = await usersCollection.insertOne(newUser);

        if (!result.acknowledged) {
            throw new Error('Failed to insert user');
        }

        return NextResponse.json(newUser, { status: 201 });
    } catch (e) {
        if (e instanceof z.ZodError) {
            return NextResponse.json({ error: 'Invalid input', details: e.errors }, { status: 400 });
        }
        console.error(e);
        return NextResponse.json({ error: 'Error creating user' }, { status: 500 });
    }
}
