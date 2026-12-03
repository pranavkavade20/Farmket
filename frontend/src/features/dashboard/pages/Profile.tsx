import React, { useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { toast } from 'sonner';
import {
  Alert,
  Button,
  Container,
  Icon,
  PageHeader,
  PageSkeleton,
  RoleBadge,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui';
import { authService, useAuth } from '@/features/auth';
import { getFadeUpMotion } from '@/styles/motion';
import { extractApiErrorMessage } from '../schemas/profileSchemas';
import { ProfileOverviewHeader } from '../components/ProfileOverviewHeader';
import { PersonalInfoForm } from '../components/PersonalInfoForm';
import { RoleWorkspaceProfileForm } from '../components/RoleWorkspaceProfileForm';
import {
  ActiveSessionsPanel,
  SecurityCredentialsPanel,
} from '../components/SecuritySessionsSection';

type ProfileTab = 'personal' | 'workspace' | 'security' | 'sessions';

export const Profile: React.FC = () => {
  const { user, updateUser, logoutAll } = useAuth();
  const shouldReduceMotion = Boolean(useReducedMotion());
  const [activeTab, setActiveTab] = useState<ProfileTab>('personal');
  const [isResendingVerification, setIsResendingVerification] = useState(false);

  if (!user) {
    return (
      <Container maxWidth="default" className="py-[var(--space-6)] min-[600px]:py-[var(--space-8)]">
        <PageSkeleton variant="list" />
      </Container>
    );
  }

  const hasRoleWorkspace = user.user_type === 'farmer' || user.user_type === 'buyer';
  const effectiveTab: ProfileTab =
    activeTab === 'workspace' && !hasRoleWorkspace ? 'personal' : activeTab;

  const handleResendVerification = async () => {
    setIsResendingVerification(true);
    try {
      const response = await authService.resendVerification(user.email);
      toast.success(
        response.detail || 'Verification link sent. Check your inbox and spam folder.'
      );
    } catch (err) {
      toast.error(
        extractApiErrorMessage(
          err,
          'Could not resend verification email right now. Please try again shortly.'
        )
      );
    } finally {
      setIsResendingVerification(false);
    }
  };

  return (
    <Container
      maxWidth="default"
      className="py-[var(--space-6)] min-[600px]:py-[var(--space-8)] flex flex-col gap-[var(--space-6)]"
    >
      <motion.div {...getFadeUpMotion(shouldReduceMotion, 0)}>
        <PageHeader
          title="Account & Profile Settings"
          description="Manage your personal identity, workspace preferences, password, and active login sessions."
          badge={<RoleBadge role={user.user_type} size="sm" />}
          backLink={{
            to: '/dashboard',
            label: 'Back to Dashboard',
          }}
        />
      </motion.div>

      {!user.is_verified && (
        <motion.div {...getFadeUpMotion(shouldReduceMotion, 0.03)}>
          <Alert
            variant="warning"
            title="Email address verification pending"
            action={
              <Button
                type="button"
                variant="tonal"
                size="sm"
                isLoading={isResendingVerification}
                disabled={isResendingVerification}
                onClick={handleResendVerification}
              >
                Resend Verification Link
              </Button>
            }
          >
            Verify your email address ({user.email}) so you can recover account access and receive critical order alerts.
          </Alert>
        </motion.div>
      )}

      <motion.div {...getFadeUpMotion(shouldReduceMotion, 0.06)}>
        <ProfileOverviewHeader user={user} onUserUpdate={updateUser} />
      </motion.div>

      <motion.div {...getFadeUpMotion(shouldReduceMotion, 0.09)}>
        <Tabs
          value={effectiveTab}
          onValueChange={(nextValue) => setActiveTab(nextValue as ProfileTab)}
        >
          <TabsList aria-label="Account settings sections">
            <TabsTrigger value="personal">
              <Icon name="person" size="sm" />
              <span>Personal Info</span>
            </TabsTrigger>

            {hasRoleWorkspace && (
              <TabsTrigger value="workspace">
                <Icon
                  name={user.user_type === 'farmer' ? 'eco' : 'local_shipping'}
                  size="sm"
                />
                <span>
                  {user.user_type === 'farmer' ? 'Farm Profile' : 'Buyer Preferences'}
                </span>
              </TabsTrigger>
            )}

            <TabsTrigger value="security">
              <Icon name="lock" size="sm" />
              <span>Password & Security</span>
            </TabsTrigger>

            <TabsTrigger value="sessions">
              <Icon name="smartphone" size="sm" />
              <span>Active Sessions</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="personal">
            <PersonalInfoForm user={user} onUserUpdate={updateUser} />
          </TabsContent>

          {hasRoleWorkspace && (
            <TabsContent value="workspace">
              <RoleWorkspaceProfileForm user={user} />
            </TabsContent>
          )}

          <TabsContent value="security">
            <SecurityCredentialsPanel user={user} />
          </TabsContent>

          <TabsContent value="sessions">
            <ActiveSessionsPanel user={user} onLogoutAll={logoutAll} />
          </TabsContent>
        </Tabs>
      </motion.div>
    </Container>
  );
};

export default Profile;
