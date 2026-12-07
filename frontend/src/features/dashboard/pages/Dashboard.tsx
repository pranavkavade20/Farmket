import { Navigate } from 'react-router-dom';
import { useAuth } from '@/features/auth';
import { PageSkeleton } from '@/components/ui';
import FarmerDashboard from './FarmerDashboard';
import BuyerDashboard from './BuyerDashboard';

const Dashboard = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return <PageSkeleton variant="grid" delayMs={150} padded={false} />;
  }

  if (user?.user_type === 'farmer') {
    return <FarmerDashboard />;
  }

  if (user?.user_type === 'buyer') {
    return <BuyerDashboard />;
  }

  if (user?.user_type === 'admin') {
    return <Navigate to="/dashboard/admin/executive" replace />;
  }

  return <Navigate to="/login" replace />;
};

export default Dashboard;
