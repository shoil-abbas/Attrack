

export type Student = {
  id: string;
  name: string;
  consent?: {
      face?: boolean;
  };
  faceEnrollmentHash?: string;
  faceEnrollmentVersion?: number;
  deviceHashes?: string[];
};

export type Teacher = {
  id: string;
  name: string;
};

export type Admin = {
  id: string;
  name: string;
}

export type WifiFingerprint = {
  pointId: string;
  avgReadings: { [bssid: string]: number };
  samplesCount: number;
};

export type Class = {
  id: string;
  name: string;
  teacher: Teacher;
  students: Student[];
  subject: string;
  schedule: string;
  level: string;
  geofence?: {
    lat: number;
    lng: number;
    radiusMeters: number;
  };
  wifiFingerprint?: {
    apList: string[];
    fingerprints: WifiFingerprint[];
    maxDistance: number; // For score normalization
  };
};

export type AttendanceRecord = {
  id: string;
  student: Student;
  class: Class;
  date: string;
  status: 'Present' | 'Absent' | 'Late';
  method: 'QR' | 'Face' | 'Manual' | 'Bluetooth' | 'Geo' | 'WiFi' | 'Multi';
};

export type Task = {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  class: Class;
  isCompleted: boolean;
};

export type FaceVerificationRequest = {
  id:string;
  student: Student;
  photoDataUri: string;
  location: { lat: number; lon: number };
  timestamp: number;
  status: 'pending' | 'approved' | 'rejected';
}

export const students: Student[] = [
  { id: 's1', name: 'Akash Sarswat', consent: { face: true } },
  { id: 's2', name: 'Mohd Anas', consent: { face: true } },
  { id: 's3', name: 'Mohd Sohil Khan', consent: { face: false } },
  { id: 's4', name: 'Arpita Yadav', consent: { face: true } },
  { id: 's5', name: 'Md Kaif', consent: { face: true } },
];

export const teachers: Teacher[] = [
  { id: 't1', name: 'Mr. Abhay Choudhary' },
  { id: 't2', name: 'Mr. Saurabh Pathak' },
];

export const classes: Class[] = [
  {
    id: 'c1',
    name: 'DAA',
    teacher: teachers[0],
    students: students.slice(0, 3),
    subject: 'Computer Science',
    schedule: 'Mon, Wed, Fri 10:00 AM',
    level: 'Intermediate',
    geofence: { lat: 34.0522, lng: -118.2437, radiusMeters: 50 },
    wifiFingerprint: {
      apList: ["aa:bb:cc:dd:ee:01", "aa:bb:cc:dd:ee:02", "aa:bb.cc:dd:ee:03"],
      fingerprints: [
        { pointId: "p1", avgReadings: { "aa:bb:cc:dd:ee:01": -55, "aa:bb:cc:dd:ee:02": -65, "aa:bb.cc:dd:ee:03": -75 }, samplesCount: 10 },
        { pointId: "p2", avgReadings: { "aa:bb:cc:dd:ee:01": -58, "aa:bb:cc:dd:ee:02": -62, "aa:bb.cc:dd:ee:03": -78 }, samplesCount: 10 },
      ],
      maxDistance: 100, // For score normalization
    }
  },
  {
    id: 'c2',
    name: 'Python',
    teacher: teachers[1],
    students: students.slice(2, 5),
    subject: 'Programming',
    schedule: 'Tue, Thu 1:00 PM',
    level: 'Beginner',
    geofence: { lat: 40.7128, lng: -74.0060, radiusMeters: 30 },
  },
  {
    id: 'c3',
    name: 'DBMS',
    teacher: teachers[0],
    students: students,
    subject: 'Database Systems',
    schedule: 'Mon, Wed 2:00 PM',
    level: 'Advanced',
    geofence: { lat: 28.6139, lng: 77.2090, radiusMeters: 100 },
  },
];

export const attendance: AttendanceRecord[] = [
  { id: 'a1', student: students[0], class: classes[0], date: '2024-05-20', status: 'Present', method: 'QR' },
  { id: 'a2', student: students[1], class: classes[0], date: '2024-05-20', status: 'Present', method: 'Face' },
  { id: 'a3', student: students[2], class: classes[0], date: '2024-05-20', status: 'Absent', method: 'Manual' },
  { id: 'a4', student: students[3], class: classes[1], date: '2024-05-21', status: 'Present', method: 'QR' },
  { id: 'a5', student: students[4], class: classes[1], date: '2024-05-21', status: 'Late', method: 'Manual' },
  { id: 'a6', student: students[0], class: classes[2], date: '2024-05-22', status: 'Present', method: 'Face' },
  { id: 'a7', student: students[0], class: classes[0], date: '2024-05-27', status: 'Present', method: 'QR' },
  { id: 'a8', student: students[0], class: classes[1], date: '2024-05-28', status: 'Present', method: 'QR' },
  { id: 'a9', student: students[0], class: classes[2], date: '2024-05-29', status: 'Present', method: 'Face' },
];

export const tasks: Task[] = [
  { id: 'task1', title: 'Assignment 1', description: 'Complete Chapter 5 exercises.', dueDate: '2024-06-05', class: classes[0], isCompleted: false },
  { id: 'task2', title: 'Assignment 2', description: 'Solve ten pattern problems.', dueDate: '2024-06-07', class: classes[1], isCompleted: true },
  { id: 'task3', title: 'Assignment 3', description: 'Lab Report: Projectile Motion', dueDate: '2024-06-03', class: classes[2], isCompleted: false },
];

export const faceVerificationRequests: FaceVerificationRequest[] = [
    {
        id: 'fv1',
        student: students[3],
        photoDataUri: '',
        location: { lat: 34.0522, lon: -118.2437 },
        timestamp: Date.now() - 5 * 60 * 1000, // 5 minutes ago
        status: 'pending',
    },
     {
        id: 'fv2',
        student: students[4],
        photoDataUri: '',
        location: { lat: 40.7128, lon: -74.0060 },
        timestamp: Date.now() - 10 * 60 * 1000, // 10 minutes ago
        status: 'pending',
    }
];
