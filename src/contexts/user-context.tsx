'use client';
import React, { createContext, useContext, useState, useMemo, useEffect } from 'react';
import Cookies from 'js-cookie';
import type { Student } from '@/lib/mock-data';

export type Role = 'teacher' | 'student' | 'admin';

interface UserContextType {
  role: Role;
  setRole: (role: Role) => void;
  name: string;
  email: string;
  user: Omit<Student, 'avatar'>;
}

const UserContext = createContext<UserContextType | undefined>(undefined);

// Dummy tokens for demonstration. In a real app, these would be fetched from your auth provider.
const dummyTokens = {
    teacher: 'dummy-teacher-token',
    student: 'dummy-student-token',
    admin: 'dummy-admin-token',
};

export const UserProvider = ({ children }: { children: React.ReactNode }) => {
  const [role, setRoleState] = useState<Role>(() => {
    // On initial load, try to get the role from cookies.
    // If it doesn't exist, it will be undefined, and we'll set a default later.
    return (Cookies.get('userRole') as Role) || 'teacher';
  });

  const setRole = (newRole: Role) => {
    setRoleState(newRole);
    Cookies.set('userRole', newRole, { expires: 7 });
    // In a real app, you would get this token from Firebase Auth after login
    // For this demo, we'll use a dummy token.
    Cookies.set('firebaseIdToken', dummyTokens[newRole], { expires: 7 });
  };

  useEffect(() => {
    // This effect runs once on mount to synchronize the state with the cookie
    // or set a default if no cookie exists.
    const savedRole = Cookies.get('userRole');
    if (savedRole) {
      setRole(savedRole as Role);
    } else {
      setRole('teacher'); // Set default role if no cookie is found
    }
  }, []);

  const user = useMemo(() => {
    switch (role) {
      case 'student':
        return { id: 's1', name: 'Akash Sarswat', email: 'akash@gmail.com' };
      case 'admin':
        return { id: 'admin1', name: 'Admin User', email: 'admin@example.com' };
      case 'teacher':
      default:
        return { id: 't1', name: 'Mr. Abhay Choudhary', email: 'abhay@gmail.com' };
    }
  }, [role]);

  const value = {
    role,
    setRole,
    name: user.name,
    email: user.email,
    user: user as Omit<Student, 'avatar'>,
  };

  return (
    <UserContext.Provider value={value}>
      {children}
    </UserContext.Provider>
  );
};

export const useUser = () => {
  const context = useContext(UserContext);
  if (context === undefined) {
    throw new Error('useUser must be used within a UserProvider');
  }
  return context;
};
