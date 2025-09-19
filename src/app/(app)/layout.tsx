'use client'

import Link from "next/link"
import { useState } from "react"
import {
  Bell,
  CheckCircle,
  Home,
  ListTodo,
  BarChart,
  Settings,
  Shield,
  AlertTriangle,
  UserPlus,
  BookPlus,
} from "lucide-react"
import { usePathname } from 'next/navigation'
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarInset,
  SidebarTrigger,
  SidebarFooter,
} from "@/components/ui/sidebar"
import { Icons } from "@/components/icons"
import { UserNav } from "@/components/user-nav"
import { useUser } from "@/contexts/user-context"
import ClientOnly from "@/components/client-only"


const navItems = [
    { href: "/dashboard", icon: Home, label: "Dashboard", roles: ['teacher', 'student', 'admin'] },
    { href: "/attendance", icon: CheckCircle, label: "Attendance", roles: ['teacher', 'student'] },
    { href: "/tasks", icon: ListTodo, label: "Tasks", roles: ['teacher', 'student'] },
    { href: "/reports", icon: BarChart, label: "Reports", roles: ['teacher', 'admin'] },
    { href: "/admin", icon: Shield, label: "Admin", roles: ['admin'] },
    { href: "/settings", icon: Settings, label: "Settings", roles: ['teacher', 'student', 'admin'] },
]

const teacherNotifications = [
    {
        icon: <CheckCircle className="text-green-500" />,
        title: "Attendance Session Ended",
        description: "Your 'Python' class session has ended.",
    },
    {
        icon: <AlertTriangle className="text-yellow-500" />,
        title: "Absences Recorded",
        description: "3 students were marked absent in 'DAA'.",
    },
    {
        icon: <ListTodo />,
        title: "Assignment Submitted",
        description: "Akash Sarswat submitted 'Assignment 1'.",
    }
];

const studentNotifications = [
    {
        icon: <CheckCircle className="text-green-500" />,
        title: "New assignment graded",
        description: "Your DAA assignment scored 95%.",
    },
    {
        icon: <CheckCircle className="text-green-500" />,
        title: "Attendance marked",
        description: "You were marked present for Python.",
    },
    {
        icon: <ListTodo />,
        title: "New Task Added",
        description: "A new task was added for DBMS.",
    }
];

const adminNotifications = [
     {
        icon: <UserPlus className="text-blue-500" />,
        title: "New User Created",
        description: "A new student 'Ravi Kumar' was added.",
    },
    {
        icon: <BookPlus className="text-blue-500" />,
        title: "New Class Added",
        description: "Class 'Operating Systems' was created.",
    },
    {
        icon: <AlertTriangle className="text-yellow-500" />,
        title: "High System Load",
        description: "CPU usage at 85%. Consider scaling.",
    }
];


export default function AppLayout({ children }: { children: React.ReactNode }) {
    const { role } = useUser();
    const pathname = usePathname();
    const [showNotificationBadge, setShowNotificationBadge] = useState(true);
    
    const getNotifications = () => {
        switch (role) {
            case 'teacher':
                return teacherNotifications;
            case 'student':
                return studentNotifications;
            case 'admin':
                return adminNotifications;
            default:
                return [];
        }
    }

    const notifications = getNotifications();

    const handleNotificationOpenChange = (isOpen: boolean) => {
        if (isOpen) {
            setShowNotificationBadge(false);
        }
    };

    return (
      <ClientOnly>
        <SidebarProvider>
            <Sidebar>
                <SidebarHeader>
                    <Icons.logo />
                </SidebarHeader>
                <SidebarContent>
                    <SidebarMenu>
                        {navItems.map((item) => (
                            item.roles.includes(role) && (
                                <SidebarMenuItem key={item.href}>
                                    <Link href={item.href}>
                                        <SidebarMenuButton isActive={pathname === item.href}>
                                            <item.icon />
                                            <span>{item.label}</span>
                                        </SidebarMenuButton>
                                    </Link>
                                </SidebarMenuItem>
                            )
                        ))}
                    </SidebarMenu>
                </SidebarContent>
            </Sidebar>
            <SidebarInset className="flex flex-col">
                <header className="flex h-14 items-center gap-4 border-b bg-card px-4 lg:h-[60px] lg:px-6 sticky top-0 z-30">
                    <SidebarTrigger className="md:hidden"/>
                    <div className="w-full flex-1">
                        {/* Can add breadcrumbs here */}
                    </div>
                    <DropdownMenu onOpenChange={handleNotificationOpenChange}>
                        <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="icon" className="h-8 w-8 relative">
                                <Bell className="h-4 w-4" />
                                {notifications.length > 0 && showNotificationBadge && (
                                    <span className="absolute -top-1 -right-1 flex h-3 w-3">
                                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
                                        <span className="relative inline-flex rounded-full h-3 w-3 bg-primary"></span>
                                    </span>
                                )}
                                <span className="sr-only">Toggle notifications</span>
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-80">
                            <DropdownMenuLabel>Notifications</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            {notifications.length > 0 ? (
                                notifications.map((notification, index) => (
                                    <DropdownMenuItem key={index} className="flex items-start gap-3">
                                        <div className="mt-1">{notification.icon}</div>
                                        <div className="flex flex-col">
                                            <p className="font-medium">{notification.title}</p>
                                            <p className="text-xs text-muted-foreground">{notification.description}</p>
                                        </div>
                                    </DropdownMenuItem>
                                ))
                            ) : (
                                <DropdownMenuItem disabled>No new notifications</DropdownMenuItem>
                            )}
                             <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-center justify-center text-sm text-muted-foreground">
                                View all notifications
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                    <UserNav />
                </header>
                <main className="flex-1 p-4 sm:px-6 sm:py-0 md:gap-8 overflow-y-auto">
                    {children}
                </main>
            </SidebarInset>
        </SidebarProvider>
    </ClientOnly>
    )
}
