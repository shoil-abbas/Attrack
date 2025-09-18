
'use client'

import { useState, useRef, useEffect } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import jsQR from 'jsqr'
import {
  Camera,
  QrCode,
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
  CardFooter,
  CardHeader,
  CardTitle,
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
import { classes, attendance, students, faceVerificationRequests as initialFaceVerificationRequests, FaceVerificationRequest } from '@/lib/mock-data'
import { useToast } from '@/hooks/use-toast'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog"
import Cookies from 'js-cookie'


const TeacherAttendance = ({ verifications, setVerifications }: { verifications: FaceVerificationRequest[], setVerifications: React.Dispatch<React.SetStateAction<FaceVerificationRequest[]>> }) => {
    const { toast } = useToast()
    const [selectedClass, setSelectedClass] = useState<string | null>(null)
    const [sessionStarted, setSessionStarted] = useState(false)
    const [attendanceMethod, setAttendanceMethod] = useState<'qr' | 'face' | null>(null)
    const [sessionQrValue, setSessionQrValue] = useState<string | null>(null)

    const handleVerification = (id: string, status: 'approved' | 'rejected') => {
        setVerifications(verifications.map(v => v.id === id ? {...v, status} : v));
         toast({
            title: `Request ${status}`,
            description: `The student's attendance has been marked.`,
        });
    }

    const handleStartSession = () => {
        if(selectedClass) {
            setSessionStarted(true)
            const sessionValue = JSON.stringify({
                classId: selectedClass,
                timestamp: Date.now(),
            });
            setSessionQrValue(sessionValue);
        }
    }
    
    const handleEndSession = () => {
        setSessionStarted(false); 
        setAttendanceMethod(null);
        setSessionQrValue(null);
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
                        <CardDescription>Start a session to record student attendance.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {!sessionStarted ? (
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
                                    <h3 className="text-lg font-semibold">{currentClass?.name} Session</h3>
                                     <Button variant="outline" size="sm" onClick={handleEndSession}>End Session</Button>
                                 </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <Button variant={attendanceMethod === 'qr' ? 'default' : 'outline'} size="lg" className="h-auto py-4" onClick={() => setAttendanceMethod('qr')}>
                                        <div className="flex flex-col items-center gap-2">
                                            <QrCode className="w-8 h-8"/>
                                            <span>QR Code</span>
                                        </div>
                                    </Button>
                                    <Button variant={attendanceMethod === 'face' ? 'default' : 'outline'} size="lg" className="h-auto py-4" onClick={() => setAttendanceMethod('face')}>
                                        <div className="flex flex-col items-center gap-2">
                                            <Camera className="w-8 h-8"/>
                                            <span>Multi-Factor</span>
                                        </div>
                                    </Button>
                                </div>
                                {attendanceMethod === 'qr' && sessionQrValue && (
                                    <Card className="flex flex-col items-center p-6 bg-secondary">
                                        <CardTitle>Scan to Join</CardTitle>
                                        <CardDescription>Students can scan this QR code to mark attendance.</CardDescription>
                                        <div className="p-4 my-4 bg-white rounded-lg">
                                          <QRCodeSVG value={sessionQrValue} size={256} />
                                        </div>
                                    </Card>
                                )}
                                {attendanceMethod === 'face' && (
                                     <Card className="p-4">
                                       <CardTitle className="mb-2">Live Verification</CardTitle>
                                       <CardDescription className="mb-4">System is live. Students can now use the multi-factor attendance option on their devices.</CardDescription>
                                       <div className="text-center py-8">
                                            <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
                                            <p className="text-muted-foreground">Waiting for student check-ins...</p>
                                       </div>
                                    </Card>
                                )}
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

const StudentAttendance = ({ setVerifications }: { setVerifications: React.Dispatch<React.SetStateAction<FaceVerificationRequest[]>> }) => {
    const { toast } = useToast();
    const { user } = useUser();
    const [isScanning, setIsScanning] = useState(false);
    const [isVerifying, setIsVerifying] = useState(false);
    const [verificationStatus, setVerificationStatus] = useState<'pending' | 'success' | 'failed' | 'error' | null>(null);
    const [finalStatus, setFinalStatus] = useState<string | null>(null);
    const [selectedClassId, setSelectedClassId] = useState<string | null>(null);


    const videoRef = useRef<HTMLVideoElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const requestRef = useRef<number>();

    const startScan = async () => {
        setIsScanning(true);
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                videoRef.current.setAttribute("playsinline", "true"); 
                await videoRef.current.play();
                requestRef.current = requestAnimationFrame(tick);
            }
        } catch (err) {
            console.error("Error accessing camera: ", err);
            handleScanError("Could not access camera. Please check permissions.");
        }
    };

    const stopScan = () => {
        if (videoRef.current && videoRef.current.srcObject) {
            const stream = videoRef.current.srcObject as MediaStream;
            stream.getTracks().forEach(track => track.stop());
            videoRef.current.srcObject = null;
        }
        if (requestRef.current) {
            cancelAnimationFrame(requestRef.current);
        }
        setIsScanning(false);
    };

    const tick = () => {
        if (videoRef.current && videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA && canvasRef.current) {
            const video = videoRef.current;
            const canvas = canvasRef.current;
            const context = canvas.getContext("2d");

            if (context) {
                canvas.height = video.videoHeight;
                canvas.width = video.videoWidth;
                context.drawImage(video, 0, 0, canvas.width, canvas.height);
                const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
                const code = jsQR(imageData.data, imageData.width, imageData.height, {
                    inversionAttempts: "dontInvert",
                });

                if (code && code.data) {
                    handleScanSuccess(code.data);
                    return; 
                }
            }
        }
        requestRef.current = requestAnimationFrame(tick);
    };
    
    useEffect(() => {
        return () => {
            if (requestRef.current) {
                cancelAnimationFrame(requestRef.current);
            }
        };
    }, []);


    const handleScanSuccess = (scannedData: string | null) => {
        stopScan();

        if (!scannedData) {
            handleScanError("No data found in QR code.");
            return;
        }
        
        try {
            const data = JSON.parse(scannedData);
            if (data.classId && data.timestamp) {
                toast({
                    title: "Attendance Marked!",
                    description: "You have been successfully marked as present.",
                });
            } else {
                throw new Error("Invalid QR code data");
            }
        } catch (e) {
            handleScanError("The scanned QR code is not a valid attendance code.");
        }
    };

    const handleScanError = (errorMessage: string) => {
        stopScan();
        toast({
            title: "Scan Failed",
            description: errorMessage,
            variant: "destructive",
        });
    };

    const startMultiFactorAuth = async () => {
        if (!selectedClassId) {
            toast({ title: "Error", description: "Please select a class first.", variant: "destructive" });
            return;
        }

        setIsVerifying(true);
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
                classId: selectedClassId,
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
            setIsVerifying(false);
        }
    };


    const renderVerificationStatus = () => {
        if (verificationStatus === 'success' && finalStatus) {
            const isPresent = finalStatus === 'present';
            return (
                 <CardFooter>
                    <div className={`w-full text-center p-4 rounded-lg ${isPresent ? 'bg-green-100 dark:bg-green-900/50 text-green-800 dark:text-green-200' : 'bg-yellow-100 dark:bg-yellow-900/50 text-yellow-800 dark:text-yellow-200'}`}>
                        {isPresent ? <CheckCircle className="w-6 h-6 inline-block mr-2" /> : <AlertTriangle className="w-6 h-6 inline-block mr-2" />}
                        Attendance Status: <span className="font-bold capitalize">{finalStatus}</span>
                    </div>
                </CardFooter>
            );
        }
        if (verificationStatus === 'pending') {
             return (
                <CardFooter>
                    <div className="w-full text-center p-4 bg-blue-100 dark:bg-blue-900/50 rounded-lg text-blue-800 dark:text-blue-200">
                       <Loader2 className="w-6 h-6 inline-block mr-2 animate-spin" />
                        Verifying attendance...
                    </div>
                </CardFooter>
            );
        }
        if (verificationStatus === 'error') {
             return (
                <CardFooter>
                    <div className="w-full text-center p-4 bg-red-100 dark:bg-red-900/50 rounded-lg text-red-800 dark:text-red-200">
                        <XCircle className="w-6 h-6 inline-block mr-2" />
                        An error occurred during verification. Please try again.
                    </div>
                </CardFooter>
            );
        }
        return null;
    }


    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-3 space-y-6">
                <Card>
                    <CardHeader>
                        <CardTitle>Join Session</CardTitle>
                        <CardDescription>Join your class session using one of the methods below.</CardDescription>
                    </CardHeader>
                    <CardContent className="grid md:grid-cols-2 gap-4">
                        <Button size="lg" className="h-24" onClick={startScan} disabled={isScanning || isVerifying}>
                            <QrCode className="mr-2 h-6 w-6" /> Scan QR Code
                        </Button>
                        <div className="flex flex-col gap-2">
                             <Select onValueChange={setSelectedClassId} disabled={isVerifying}>
                                <SelectTrigger>
                                    <SelectValue placeholder="1. Select Class" />
                                </SelectTrigger>
                                <SelectContent>
                                    {classes.map(c => (
                                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <Button size="lg" className="h-24" variant="secondary" onClick={startMultiFactorAuth} disabled={!selectedClassId || isVerifying}>
                                {isVerifying ? (
                                    <>
                                    <Loader2 className="mr-2 h-6 w-6 animate-spin" />
                                    Processing...
                                    </>
                                ) : (
                                     <>
                                    <Camera className="mr-2 h-6 w-6" /> 2. Use Multi-Factor
                                    </>
                                )}
                            </Button>
                        </div>
                    </CardContent>
                    {renderVerificationStatus()}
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
                                {attendance.slice(0, 3).map(att => (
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
            <Dialog open={isScanning} onOpenChange={(open) => !open && stopScan()}>
                <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle>Scan QR Code</DialogTitle>
                        <DialogDescription>
                            Point your camera at the QR code displayed by the teacher.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="relative aspect-video w-full overflow-hidden rounded-lg bg-muted">
                        <video ref={videoRef} className="h-full w-full object-cover" muted playsInline />
                        <canvas ref={canvasRef} className="hidden" />
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={stopScan}>Cancel</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    )
}


export default function AttendancePage() {
    const { role } = useUser()
    const [verifications, setVerifications] = useState(initialFaceVerificationRequests);

    return (
        <div className="flex flex-col gap-4 py-4">
            <h1 className="text-2xl font-bold">Attendance</h1>
            {role === 'teacher' ? <TeacherAttendance verifications={verifications} setVerifications={setVerifications} /> : <StudentAttendance setVerifications={setVerifications} />}
        </div>
    )
}

