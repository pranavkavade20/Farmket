import React from 'react';
import { Redirect } from 'expo-router';
import { useAuth } from '../context/AuthContext';

export default function Index() {
  const { user, authStatus } = useAuth();

  if (authStatus === 'initializing') {
    return null;
  }

  if (user) {
    if (user.user_type === 'farmer') {
      return <Redirect href="/(tabs)/farmer-dashboard" />;
    }
    return <Redirect href="/(tabs)" />;
  }

  return <Redirect href={'/(auth)/welcome' as any} />;
}
