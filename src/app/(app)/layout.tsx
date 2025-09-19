'use client'

import Link from "next/link"
import {
  Bell,
  CheckCircle,
  Home,
  ListTodo,
  BarChart,
  Settings,
  Shield,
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


export default function AppLayout({ children }: { children: React.ReactNode }) {
    const { role } = useUser();
    const pathname = usePathname();
    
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
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="icon" className="h-8 w-8">
                                <Bell className="h-4 w-4" />
                                <span className="sr-only">Toggle notifications</span>
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Notifications</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem>
                                <div className="flex flex-col">
                                    <p className="font-medium">New assignment graded</p>
                                    <p className="text-xs text-muted-foreground">Your DAA assignment scored 95%.</p>
                                </div>
                            </DropdownMenuItem>
                             <DropdownMenuItem>
                                <div className="flex flex-col">
                                    <p className="font-medium">Attendance marked</p>
                                    <p className="text-xs text-muted-foreground">You were marked present for Python.</p>
                                </div>
                            </DropdownMenuItem>
                             <DropdownMenuItem>
                                <div className="flex flex-col">
                                    <p className="font-medium">New Task Added</p>
                                    <p className="text-xs text-muted-foreground">A new task was added for DBMS.</p>
                                </div>
                            </DropdownMenuItem>
                             <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-center justify-center">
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
