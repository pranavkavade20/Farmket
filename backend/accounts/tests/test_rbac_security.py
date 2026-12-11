import io
from datetime import date, timedelta
from PIL import Image
from django.core.files.uploadedfile import SimpleUploadedFile
from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from accounts.models import BuyerProfile, FarmerProfile
from crops.models import CropGrowth, CropReservation
from notifications.models import Notification
from products.models import Category, Product

User = get_user_model()


def _make_test_image(name: str = 'test.png') -> SimpleUploadedFile:
    buf = io.BytesIO()
    Image.new('RGB', (10, 10), color='green').save(buf, format='PNG')
    buf.seek(0)
    return SimpleUploadedFile(name, buf.read(), content_type='image/png')


class RBACSecurityTests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.admin_user = User.objects.create_user(
            username='rbac_admin',
            email='rbac_admin@example.com',
            password='Password123!',
            first_name='Admin',
            last_name='User',
            user_type='admin',
            gender='others',
        )
        self.staff_user = User.objects.create_user(
            username='rbac_staff',
            email='rbac_staff@example.com',
            password='Password123!',
            first_name='Staff',
            last_name='User',
            user_type='buyer',
            gender='others',
            is_staff=True,
        )
        self.farmer1 = User.objects.create_user(
            username='rbac_farmer1',
            email='farmer1@example.com',
            password='Password123!',
            first_name='Farmer',
            last_name='One',
            user_type='farmer',
            gender='male',
        )
        self.farmer1_profile = FarmerProfile.objects.create(
            user=self.farmer1,
            farm_name='Farmer One Farm',
            farm_size=10,
            location='Nashik',
        )
        self.farmer2 = User.objects.create_user(
            username='rbac_farmer2',
            email='farmer2@example.com',
            password='Password123!',
            first_name='Farmer',
            last_name='Two',
            user_type='farmer',
            gender='female',
        )
        self.farmer2_profile = FarmerProfile.objects.create(
            user=self.farmer2,
            farm_name='Farmer Two Farm',
            farm_size=5,
            location='Pune',
        )
        self.farmer3 = User.objects.create_user(
            username='rbac_farmer3',
            email='farmer3@example.com',
            password='Password123!',
            first_name='Farmer',
            last_name='Three',
            user_type='farmer',
            gender='male',
        )
        self.buyer1 = User.objects.create_user(
            username='rbac_buyer1',
            email='buyer1@example.com',
            password='Password123!',
            first_name='Buyer',
            last_name='One',
            user_type='buyer',
            gender='female',
        )
        self.buyer2 = User.objects.create_user(
            username='rbac_buyer2',
            email='buyer2@example.com',
            password='Password123!',
            first_name='Buyer',
            last_name='Two',
            user_type='buyer',
            gender='male',
        )
        self.buyer2_profile = BuyerProfile.objects.create(
            user=self.buyer2,
            company_name='Buyer Two Co',
            delivery_address='Mumbai',
        )

        self.category = Category.objects.create(name='Vegetables', slug='vegetables')
        self.product1 = Product.objects.create(
            farmer=self.farmer1,
            category=self.category,
            name='Organic Tomatoes',
            description='Fresh tomatoes',
            price='40.00',
            stock_quantity=50,
            is_available=True,
        )
        self.crop1 = CropGrowth.objects.create(
            farmer=self.farmer1,
            product=self.product1,
            sowing_date=date.today() - timedelta(days=20),
            expected_harvest_date=date.today() + timedelta(days=20),
            expected_quantity=100,
            available_quantity=80,
            stage='GROWING',
        )
        self.reservation1 = CropReservation.objects.create(
            buyer=self.buyer1,
            crop_growth=self.crop1,
            quantity_reserved=5,
        )
        self.notif_buyer1 = Notification.objects.create(
            user=self.buyer1,
            notification_type='system',
            title='Original Title',
            message='Original Message',
        )

    # ── 1. Registration & Platform Login Guard ────────────────────────────────

    def test_register_rejects_admin_user_type(self):
        payload = {
            'username': 'hacker_admin',
            'email': 'hacker@example.com',
            'first_name': 'Hack',
            'last_name': 'Er',
            'password': 'SecurePassword123!',
            'confirm_password': 'SecurePassword123!',
            'user_type': 'admin',
            'gender': 'male',
        }
        res = self.client.post('/api/accounts/register/', payload)
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('user_type', res.data)
        self.assertFalse(User.objects.filter(email='hacker@example.com').exists())

    def test_mobile_login_rejects_admin_and_staff_accounts(self):
        # Admin blocked on Mobile (/api/accounts/login/ and /api/token/)
        for endpoint in ('/api/accounts/login/', '/api/token/'):
            res_admin = self.client.post(
                endpoint,
                {'email': self.admin_user.email, 'password': 'Password123!'},
                HTTP_X_CLIENT_PLATFORM='mobile',
            )
            self.assertEqual(res_admin.status_code, status.HTTP_403_FORBIDDEN)
            self.assertNotIn('access', res_admin.data)

            res_staff = self.client.post(
                endpoint,
                {'email': self.staff_user.email, 'password': 'Password123!'},
                HTTP_X_CLIENT_PLATFORM='mobile',
            )
            self.assertEqual(res_staff.status_code, status.HTTP_403_FORBIDDEN)
            self.assertNotIn('access', res_staff.data)

        # Invalid password still returns 401 (no role enumeration)
        res_wrong_pw = self.client.post(
            '/api/accounts/login/',
            {'email': self.admin_user.email, 'password': 'WrongPassword!'},
            HTTP_X_CLIENT_PLATFORM='mobile',
        )
        self.assertEqual(res_wrong_pw.status_code, status.HTTP_401_UNAUTHORIZED)

        # Web login (no Mobile header) succeeds for admin
        res_web = self.client.post(
            '/api/accounts/login/',
            {'email': self.admin_user.email, 'password': 'Password123!'},
        )
        self.assertEqual(res_web.status_code, status.HTTP_200_OK)
        self.assertIn('access', res_web.data)

        # Mobile login succeeds for buyer and farmer
        for user in (self.buyer1, self.farmer1):
            res_ok = self.client.post(
                '/api/accounts/login/',
                {'email': user.email, 'password': 'Password123!'},
                HTTP_X_CLIENT_PLATFORM='mobile',
            )
            self.assertEqual(res_ok.status_code, status.HTTP_200_OK)
            self.assertIn('access', res_ok.data)

    # ── 2. UserViewSet & Role Escalation ──────────────────────────────────────

    def test_user_viewset_requires_admin_and_blocks_self_escalation(self):
        for non_admin in (self.buyer1, self.farmer1):
            self.client.force_authenticate(user=non_admin)
            self.assertEqual(
                self.client.get('/api/accounts/users/').status_code,
                status.HTTP_403_FORBIDDEN,
            )
            self.assertEqual(
                self.client.patch(
                    f'/api/accounts/users/{non_admin.id}/',
                    {'user_type': 'admin'},
                ).status_code,
                status.HTTP_403_FORBIDDEN,
            )
            non_admin.refresh_from_db()
            self.assertNotEqual(non_admin.user_type, 'admin')

        self.client.force_authenticate(user=self.admin_user)
        res_admin = self.client.get('/api/accounts/users/')
        self.assertEqual(res_admin.status_code, status.HTTP_200_OK)

        # Generic PATCH/PUT/DELETE/POST on UserViewSet is disabled for admins so account governance
        # must route through GovernanceService + AdminAuditLog (returning 405 Method Not Allowed).
        res_admin_patch = self.client.patch(
            f'/api/accounts/users/{self.buyer1.id}/',
            {'user_type': 'admin', 'first_name': 'Updated'},
        )
        self.assertEqual(res_admin_patch.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)
        self.buyer1.refresh_from_db()
        self.assertEqual(self.buyer1.user_type, 'buyer')
        self.assertNotEqual(self.buyer1.first_name, 'Updated')

    # ── 3. FarmerProfileViewSet & BuyerProfileViewSet ─────────────────────────

    def test_farmer_profile_ownership_enforcement(self):
        # Cross-farmer mutation blocked
        self.client.force_authenticate(user=self.farmer2)
        res_patch = self.client.patch(
            f'/api/accounts/farmers/{self.farmer1_profile.id}/',
            {'farm_name': 'Hijacked Farm'},
        )
        self.assertEqual(res_patch.status_code, status.HTTP_403_FORBIDDEN)
        res_del = self.client.delete(f'/api/accounts/farmers/{self.farmer1_profile.id}/')
        self.assertEqual(res_del.status_code, status.HTTP_403_FORBIDDEN)

        # Owner allowed
        self.client.force_authenticate(user=self.farmer1)
        res_owner = self.client.patch(
            f'/api/accounts/farmers/{self.farmer1_profile.id}/',
            {'farm_name': 'Updated Farmer One Farm'},
        )
        self.assertEqual(res_owner.status_code, status.HTTP_200_OK)

        # Farmer without profile can create one; duplicate is blocked; buyer cannot create
        self.client.force_authenticate(user=self.buyer1)
        res_buyer_create = self.client.post(
            '/api/accounts/farmers/',
            {'farm_name': 'Fake Farm', 'farm_size': '2.0', 'location': 'Delhi'},
        )
        self.assertEqual(res_buyer_create.status_code, status.HTTP_403_FORBIDDEN)

        self.client.force_authenticate(user=self.farmer3)
        res_f3 = self.client.post(
            '/api/accounts/farmers/',
            {'farm_name': 'Farmer Three Farm', 'farm_size': '4.0', 'location': 'Surat'},
        )
        self.assertEqual(res_f3.status_code, status.HTTP_201_CREATED)
        res_f3_dup = self.client.post(
            '/api/accounts/farmers/',
            {'farm_name': 'Dup Farm', 'farm_size': '4.0', 'location': 'Surat'},
        )
        self.assertEqual(res_f3_dup.status_code, status.HTTP_400_BAD_REQUEST)

    def test_buyer_profile_create_and_isolation(self):
        # Farmer cannot create buyer profile
        self.client.force_authenticate(user=self.farmer1)
        self.assertEqual(
            self.client.post('/api/accounts/buyers/', {'delivery_address': 'Addr'}).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Buyer1 creates own profile
        self.client.force_authenticate(user=self.buyer1)
        res_create = self.client.post(
            '/api/accounts/buyers/',
            {'company_name': 'Buyer One Kitchen', 'delivery_address': 'Andheri'},
        )
        self.assertEqual(res_create.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res_create.data['user']['id'], self.buyer1.id)

        # Duplicate creation returns 400
        res_dup = self.client.post(
            '/api/accounts/buyers/',
            {'delivery_address': 'Another'},
        )
        self.assertEqual(res_dup.status_code, status.HTTP_400_BAD_REQUEST)

        # Cannot access another buyer's profile
        res_other = self.client.patch(
            f'/api/accounts/buyers/{self.buyer2_profile.id}/',
            {'delivery_address': 'Hijacked'},
        )
        self.assertEqual(res_other.status_code, status.HTTP_404_NOT_FOUND)

    # ── 4. Category, ProductImage, Review, CropReservation, Notification ──────

    def test_category_writes_require_admin(self):
        # Public read allowed
        self.assertEqual(self.client.get('/api/products/categories/').status_code, status.HTTP_200_OK)

        for non_admin in (self.buyer1, self.farmer1):
            self.client.force_authenticate(user=non_admin)
            self.assertEqual(
                self.client.post('/api/products/categories/', {'name': 'Hacked'}).status_code,
                status.HTTP_403_FORBIDDEN,
            )
            self.assertEqual(
                self.client.patch(
                    f'/api/products/categories/{self.category.slug}/',
                    {'name': 'Mutated'},
                ).status_code,
                status.HTTP_403_FORBIDDEN,
            )
            self.assertEqual(
                self.client.delete(f'/api/products/categories/{self.category.slug}/').status_code,
                status.HTTP_403_FORBIDDEN,
            )

        self.client.force_authenticate(user=self.admin_user)
        res_create = self.client.post('/api/products/categories/', {'name': 'Fruits'})
        self.assertEqual(res_create.status_code, status.HTTP_201_CREATED)

    def test_product_image_ownership_and_missing_slug_404(self):
        # Non-owning farmer cannot upload image to farmer1's product
        self.client.force_authenticate(user=self.farmer2)
        res_forbidden = self.client.post(
            f'/api/products/products/{self.product1.slug}/images/',
            {'image': _make_test_image()},
            format='multipart',
        )
        self.assertEqual(res_forbidden.status_code, status.HTTP_403_FORBIDDEN)

        # Invalid product slug returns 404 (not 500)
        self.client.force_authenticate(user=self.farmer1)
        res_404 = self.client.post(
            '/api/products/products/non-existent-slug-xyz/images/',
            {'image': _make_test_image()},
            format='multipart',
        )
        self.assertEqual(res_404.status_code, status.HTTP_404_NOT_FOUND)

        # Owner upload succeeds
        res_ok = self.client.post(
            f'/api/products/products/{self.product1.slug}/images/',
            {'image': _make_test_image()},
            format='multipart',
        )
        self.assertEqual(res_ok.status_code, status.HTTP_201_CREATED)

        # Missing product slug on review returns 404 (not 500)
        self.client.force_authenticate(user=self.buyer1)
        res_rev_404 = self.client.post(
            '/api/products/products/non-existent-slug-xyz/reviews/',
            {'rating': 5, 'comment': 'Great'},
        )
        self.assertEqual(res_rev_404.status_code, status.HTTP_404_NOT_FOUND)

    def test_crop_reservation_blocks_raw_mutations_and_preserves_actions(self):
        self.client.force_authenticate(user=self.buyer1)
        self.assertEqual(
            self.client.post(
                '/api/crops/reservations/',
                {'crop_growth': self.crop1.id, 'quantity_reserved': 10},
            ).status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )
        self.assertEqual(
            self.client.patch(
                f'/api/crops/reservations/{self.reservation1.id}/',
                {'reservation_status': 'CONFIRMED'},
            ).status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )
        self.assertEqual(
            self.client.delete(f'/api/crops/reservations/{self.reservation1.id}/').status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

        # Buyer cannot approve
        self.assertEqual(
            self.client.post(f'/api/crops/reservations/{self.reservation1.id}/approve/').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Owning farmer can approve
        self.client.force_authenticate(user=self.farmer1)
        self.assertEqual(
            self.client.post(f'/api/crops/reservations/{self.reservation1.id}/approve/').status_code,
            status.HTTP_200_OK,
        )

    def test_notification_viewset_is_read_only_except_is_read(self):
        self.client.force_authenticate(user=self.buyer1)

        # POST create blocked
        self.assertEqual(
            self.client.post(
                '/api/notifications/',
                {'notification_type': 'system', 'title': 'Spoof', 'message': 'Fake'},
            ).status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

        # PUT blocked
        self.assertEqual(
            self.client.put(
                f'/api/notifications/{self.notif_buyer1.id}/',
                {'is_read': True},
            ).status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

        # PATCH updates only is_read (read-only fields stay intact)
        res_patch = self.client.patch(
            f'/api/notifications/{self.notif_buyer1.id}/',
            {'is_read': True, 'title': 'Tampered Title'},
        )
        self.assertEqual(res_patch.status_code, status.HTTP_200_OK)
        self.notif_buyer1.refresh_from_db()
        self.assertTrue(self.notif_buyer1.is_read)
        self.assertEqual(self.notif_buyer1.title, 'Original Title')

        # Other user cannot read or patch buyer1's notification
        self.client.force_authenticate(user=self.buyer2)
        self.assertEqual(
            self.client.patch(
                f'/api/notifications/{self.notif_buyer1.id}/',
                {'is_read': False},
            ).status_code,
            status.HTTP_404_NOT_FOUND,
        )
