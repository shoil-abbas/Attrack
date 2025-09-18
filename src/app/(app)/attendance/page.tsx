'use client'

import { useState, useRef, useEffect } from 'react'
import {
  Camera,
  MapPin,
  Clock,
  Check,
  X,
  AlertTriangle,
  Loader2,
  CheckCircle,
  XCircle,
} from 'lucide-react'
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { useUser } from '@/contexts/user-context'
import { classes, attendance, students, faceVerificationRequests as initialFaceVerificationRequests, FaceVerificationRequest, Class } from '@/lib/mock-data'
import { useToast } from '@/hooks/use-toast'
import Cookies from 'js-cookie'


const TeacherAttendance = ({ 
    verifications, 
    setVerifications,
    activeSession,
    setActiveSession 
}: { 
    verifications: FaceVerificationRequest[], 
    setVerifications: React.Dispatch<React.SetStateAction<string | null>>,
    activeSession: string | null,
    setActiveSession: React.Dispatch<React.SetStateAction<string | null>>
}) => {
    const { toast } = useToast()
    const [selectedClass, setSelectedClass] = useState<string | null>(null)

    const handleVerification = (id: string, status: 'approved' | 'rejected') => {
        setVerifications(verifications.map(v => v.id === id ? {...v, status} : v));
         toast({
            title: `Request ${status}`,
            description: `The student's attendance has been marked.`,
        });
    }

    const handleStartSession = () => {
        if(selectedClass) {
            setActiveSession(selectedClass);
        }
    }
    
    const handleEndSession = () => {
        setActiveSession(null); 
    }

    const currentClass = classes.find(c => c.id === selectedClass);
    const pendingVerifications = verifications.filter(v => v.status === 'pending');

    return (
        <Tabs defaultValue="take-attendance">
            <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="take-attendance">Take Attendance</TabsTrigger>
                <TabsTrigger value="verifications">Verifications <Badge className="ml-2">{pendingVerifications.length}</Badge></TabsTrigger>
                <TabsTrigger value="history">History</TabsTrigger>
            </TabsList>
            <TabsContent value="take-attendance" className="mt-4">
                 <Card>
                    <CardHeader>
                        <CardTitle>Take Attendance</CardTitle>
                        <CardDescription>Start a session to record student attendance via multi-factor authentication.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {!activeSession ? (
                            <div className="flex flex-col sm:flex-row gap-4 items-center">
                                <Select onValueChange={setSelectedClass}>
                                    <SelectTrigger className="w-full sm:w-[280px]">
                                        <SelectValue placeholder="Select a class" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {classes.map(c => (
                                            <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <Button onClick={handleStartSession} disabled={!selectedClass} className="w-full sm:w-auto">
                                    Start Session
                                </Button>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                 <div className="flex items-center justify-between">
                                    <h3 className="text-lg font-semibold">{classes.find(c => c.id === activeSession)?.name} Session</h3>
                                     <Button variant="outline" size="sm" onClick={handleEndSession}>End Session</Button>
                                 </div>
                                 <Card className="p-4">
                                   <CardTitle className="mb-2">Live Verification Active</CardTitle>
                                   <CardDescription className="mb-4">The system is live. Students can now use the multi-factor attendance option on their devices.</CardDescription>
                                   <div className="text-center py-8">
                                        <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
                                        <p className="text-muted-foreground">Waiting for student check-ins...</p>
                                   </div>
                                </Card>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </TabsContent>
            <TabsContent value="verifications" className="mt-4">
                 <Card>
                    <CardHeader>
                        <CardTitle>Manual Verifications (Legacy)</CardTitle>
                        <CardDescription>This tab is for legacy manual photo approvals and is no longer used by the new automated system.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {pendingVerifications.length === 0 ? (
                            <p className="text-muted-foreground text-center py-8">No pending manual verifications.</p>
                        ) : (
                            pendingVerifications.map(req => (
                                <Card key={req.id}>
                                    <CardContent className="pt-6 grid md:grid-cols-2 gap-4 items-center">
                                        <div className="space-y-4">
                                             <div className="flex items-center gap-4">
                                                <Avatar className="h-12 w-12">
                                                    <AvatarFallback>{req.student.name.charAt(0)}</AvatarFallback>
                                                </Avatar>
                                                <div>
                                                    <p className="font-bold">{req.student.name}</p>
                                                    <p className="text-sm text-muted-foreground">{req.student.id}</p>
                                                </div>
                                            </div>
                                            <div className="text-sm text-muted-foreground space-y-2">
                                                <div className="flex items-center gap-2">
                                                    <Clock className="w-4 h-4"/>
                                                    <span>{new Date(req.timestamp).toLocaleString()}</span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <MapPin className="w-4 h-4"/>
                                                     <span>{req.location.lat.toFixed(4)}, {req.location.lon.toFixed(4)}</span>
                                                </div>
                                            </div>
                                        </div>
                                    </CardContent>
                                    <CardFooter className="flex justify-end gap-2">
                                        <Button variant="outline" size="sm" onClick={() => handleVerification(req.id, 'rejected')}>
                                            <X className="w-4 h-4 mr-2" /> Reject
                                        </Button>
                                        <Button size="sm" onClick={() => handleVerification(req.id, 'approved')}>
                                            <Check className="w-4 h-4 mr-2" /> Approve
                                        </Button>
                                    </CardFooter>
                                </Card>
                            ))
                        )}
                    </CardContent>
                </Card>
            </TabsContent>
            <TabsContent value="history" className="mt-4">
                <Card>
                    <CardHeader>
                        <CardTitle>Attendance History</CardTitle>
                        <CardDescription>View past attendance records for your classes.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Student</TableHead>
                                    <TableHead>Class</TableHead>
                                    <TableHead>Date</TableHead>
                                    <TableHead>Status</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {attendance.map(a => (
                                    <TableRow key={a.id}>
                                        <TableCell>{a.student.name}</TableCell>
                                        <TableCell>{a.class.name}</TableCell>
                                        <TableCell>{a.date}</TableCell>
                                        <TableCell>
                                            <Badge variant={a.status === 'Present' ? 'default' : 'destructive'}>{a.status}</Badge>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            </TabsContent>
        </Tabs>
    )
}

const StudentAttendance = ({ activeSession }: { activeSession: string | null }) => {
    const { toast } = useToast();
    const { user } = useUser();
    const [isVerifying, setIsVerifying] = useState<string | null>(null); // Store classId being verified
    const [verificationStatus, setVerificationStatus] = useState<'pending' | 'success' | 'error' | null>(null);
    const [finalStatus, setFinalStatus] = useState<string | null>(null);
    const [studentClasses, setStudentClasses] = useState<Class[]>([]);

    useEffect(() => {
        // This logic correctly finds the classes a student is enrolled in from the mock data.
        const enrolledClasses = classes.filter(c => 
            c.students.some(s => s.id === user.id)
        );
        setStudentClasses(enrolledClasses);
    }, [user.id]);

    const startMultiFactorAuth = async (classId: string) => {
        setIsVerifying(classId);
        setVerificationStatus('pending');
        setFinalStatus(null);

        try {
            // In a real app, you'd integrate with on-device ML for liveness & face matching.
            // Here, we simulate the data that would be produced.
            const faceData = {
                face_pass: Math.random() > 0.1, // 90% chance of passing
                face_score: Math.random() * (1.0 - 0.7) + 0.7, // Score between 0.7 and 1.0
            };

            const geoData = await new Promise<{ lat: number, lng: number, accuracy: number }>((resolve, reject) => {
                navigator.geolocation.getCurrentPosition(
                    (position) => resolve({
                        lat: position.coords.latitude,
                        lng: position.coords.longitude,
                        accuracy: position.coords.accuracy,
                    }),
                    (error) => reject(error),
                    { enableHighAccuracy: true }
                );
            });

            // In a real app, you'd scan for Wi-Fi BSSIDs and RSSI. We'll simulate it.
            const wifiReadings = [
                { bssid: "aa:bb:cc:dd:ee:01", rssi: -50 + (Math.random() * 10 - 5) },
                { bssid: "aa:bb:cc:dd:ee:02", rssi: -60 + (Math.random() * 10 - 5) },
                { bssid: "xx:yy:zz:aa:bb:cc", rssi: -80 + (Math.random() * 10 - 5) }, // An unknown AP
            ];

            // 1. Get Nonce
            const idToken = Cookies.get('firebaseIdToken');
            if (!idToken) throw new Error("Not authenticated.");

            const nonceRes = await fetch('/api/nonce', {
                headers: { 'Authorization': `Bearer ${idToken}` }
            });
            if (!nonceRes.ok) throw new Error('Failed to get nonce.');
            const { nonce } = await nonceRes.json();

            // 2. Call Validation Endpoint
            const validationPayload = {
                classId: classId,
                nonce,
                timestamp: Date.now(),
                face: faceData,
                geo: geoData,
                readings: wifiReadings,
                deviceHash: 'device-hash-placeholder'
            };

            const res = await fetch('/api/attendance/validate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${idToken}`
                },
                body: JSON.stringify(validationPayload),
            });

            if (!res.ok) {
                const errorData = await res.json();
                throw new Error(errorData.details || 'Validation failed');

            }

            const result = await res.json();
            setFinalStatus(result.status);
            setVerificationStatus('success');

        } catch (error) {
            console.error("Multi-factor auth error:", error);
            setVerificationStatus('error');
            const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
            toast({
                title: "Validation Error",
                description: errorMessage,
                variant: "destructive",
            });
        } finally {
            // Keep status displayed, so don't reset isVerifying
            // setIsVerifying(null);
        }
    };


    const renderVerificationStatus = (c: Class) => {
        if (isVerifying !== c.id) return null;

        if (verificationStatus === 'success' && finalStatus) {
            const isPresent = finalStatus === 'present';
            return (
                 <div className={`w-full text-center p-2 mt-2 rounded-lg text-sm ${isPresent ? 'bg-green-100 dark:bg-green-900/50 text-green-800 dark:text-green-200' : 'bg-yellow-100 dark:bg-yellow-900/50 text-yellow-800 dark:text-yellow-200'}`}>
                    {isPresent ? <CheckCircle className="w-4 h-4 inline-block mr-2" /> : <AlertTriangle className="w-4 h-4 inline-block mr-2" />}
                    Status: <span className="font-bold capitalize">{finalStatus}</span>
                </div>
            );
        }
        if (verificationStatus === 'pending') {
             return (
                <div className="w-full text-center p-2 mt-2 bg-blue-100 dark:bg-blue-900/50 rounded-lg text-blue-800 dark:text-blue-200 text-sm">
                   <Loader2 className="w-4 h-4 inline-block mr-2 animate-spin" />
                    Verifying...
                </div>
            );
        }
        if (verificationStatus === 'error') {
             return (
                <div className="w-full text-center p-2 mt-2 bg-red-100 dark:bg-red-900/50 rounded-lg text-red-800 dark:text-red-200 text-sm">
                    <XCircle className="w-4 h-4 inline-block mr-2" />
                    Error. Please try again.
                </div>
            );
        }
        return null;
    }


    return (
        <div className="space-y-6">
            <Card>
                <CardHeader>
                    <CardTitle>Join Session</CardTitle>
                    <CardDescription>When a session is active for one of your classes, you can join below.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                        <p className="text-sm font-medium text-muted-foreground">Join an active session:</p>
                        {studentClasses.map(c => (
                             <div key={c.id}>
                                <Button 
                                    size="lg" 
                                    className="h-20 w-full justify-start" 
                                    variant="secondary" 
                                    onClick={() => startMultiFactorAuth(c.id)}
                                    disabled={activeSession !== c.id || !!isVerifying}
                                >
                                    {isVerifying === c.id ? (
                                        <Loader2 className="mr-4 h-6 w-6 animate-spin" />
                                    ) : (
                                        <Camera className="mr-4 h-6 w-6" />
                                    )}
                                    <div className="text-left">
                                        <p>{c.name}</p>
                                        <p className="text-xs font-normal">{activeSession === c.id ? 'Session Active - Join Now' : 'Session Inactive'}</p>
                                    </div>
                                </Button>
                                {renderVerificationStatus(c)}
                            </div>
                        ))}
                         {studentClasses.length === 0 && <p className="text-sm text-muted-foreground">You are not enrolled in any classes.</p>}
                </CardContent>
            </Card>
            <Card>
                <CardHeader>
                    <CardTitle>Attendance History</CardTitle>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Class</TableHead>
                                <TableHead>Date</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead className="text-right">Method</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {attendance.filter(a => a.student.id === user.id).slice(0, 3).map(att => (
                                <TableRow key={att.id}>
                                    <TableCell>{att.class.name}</TableCell>
                                    <TableCell>{att.date}</TableCell>
                                    <TableCell>
                                        <Badge variant={att.status === 'Present' ? 'default' : 'destructive'}>{att.status}</Badge>
                                    </TableCell>
                                    <TableCell className="text-right">{att.method}</TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    )
}


export default function AttendancePage() {
    const { role } = useUser()
    const [verifications, setVerifications] = useState(initialFaceVerificationRequests);
    
    // Use sessionStorage to persist the active session across role changes in the demo
    const [activeSession, setActiveSession] = useState<string | null>(() => {
        if (typeof window !== 'undefined') {
            return sessionStorage.getItem('activeSession');
        }
        return null;
    });

    useEffect(() => {
        if (typeof window !== 'undefined') {
            if (activeSession) {
                sessionStorage.setItem('activeSession', activeSession);
            } else {
                sessionStorage.removeItem('activeSession');
            }
        }
    }, [activeSession]);


    return (
        <div className="flex flex-col gap-4 py-4">
            <h1 className="text-2xl font-bold">Attendance</h1>
            
            {/* Always render both and control visibility with CSS */}
            {/* This ensures state is shared and updates are reflected across roles */}
            <div className={role !== 'teacher' ? 'hidden' : ''}>
                <TeacherAttendance 
                    verifications={verifications} 
                    setVerifications={setVerifications}
                    activeSession={activeSession}
                    setActiveSession={setActiveSession} 
                />
            </div>
            
            <div className={role !== 'student' ? 'hidden' : ''}>
                <StudentAttendance activeSession={activeSession} />
            </div>
        </div>
    )
}
