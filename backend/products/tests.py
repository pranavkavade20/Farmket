from decimal import Decimal
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from accounts.models import FarmerProfile
from products.models import Category, Product, Review

User = get_user_model()


class ProductIntegrityTests(TestCase):
    def setUp(self):
        self.farmer = User.objects.create_user(
            username='prod_farmer',
            email='prod_farmer@example.com',
            password='Password123!',
            first_name='Prod',
            last_name='Farmer',
            user_type='farmer',
            gender='male',
        )
        self.buyer = User.objects.create_user(
            username='prod_buyer',
            email='prod_buyer@example.com',
            password='Password123!',
            first_name='Prod',
            last_name='Buyer',
            user_type='buyer',
            gender='female',
        )
        self.category = Category.objects.create(name='Vegetables', slug='vegetables')

    def test_duplicate_product_names_generate_unique_slugs(self):
        p1 = Product.objects.create(
            farmer=self.farmer,
            category=self.category,
            name='Fresh Organic Tomatoes',
            description='First farm batch',
            price='45.00',
            stock_quantity=20,
        )
        p2 = Product.objects.create(
            farmer=self.farmer,
            category=self.category,
            name='Fresh Organic Tomatoes',
            description='Second farm batch',
            price='48.00',
            stock_quantity=15,
        )
        p3 = Product.objects.create(
            farmer=self.farmer,
            category=self.category,
            name='Fresh Organic Tomatoes',
            description='Third farm batch',
            price='50.00',
            stock_quantity=10,
        )

        self.assertEqual(p1.slug, 'fresh-organic-tomatoes-prod_farmer')
        self.assertEqual(p2.slug, 'fresh-organic-tomatoes-prod_farmer-2')
        self.assertEqual(p3.slug, 'fresh-organic-tomatoes-prod_farmer-3')
        self.assertEqual(len({p1.slug, p2.slug, p3.slug}), 3)

        # Updating an existing product keeps its own slug intact
        p1.price = '46.00'
        p1.save()
        p1.refresh_from_db()
        self.assertEqual(p1.slug, 'fresh-organic-tomatoes-prod_farmer')

    def test_long_duplicate_product_names_respect_slug_max_length(self):
        long_name = 'A' * 190
        p1 = Product.objects.create(
            farmer=self.farmer,
            category=self.category,
            name=long_name,
            description='Long batch 1',
            price='10.00',
            stock_quantity=5,
        )
        p2 = Product.objects.create(
            farmer=self.farmer,
            category=self.category,
            name=long_name,
            description='Long batch 2',
            price='12.00',
            stock_quantity=5,
        )

        max_len = Product._meta.get_field('slug').max_length
        self.assertLessEqual(len(p1.slug), max_len)
        self.assertLessEqual(len(p2.slug), max_len)
        self.assertNotEqual(p1.slug, p2.slug)

    def test_review_rating_enforces_one_to_five_bounds(self):
        product = Product.objects.create(
            farmer=self.farmer,
            category=self.category,
            name='Sweet Corn',
            description='Fresh sweet corn',
            price='30.00',
            stock_quantity=40,
        )

        valid_review = Review(product=product, buyer=self.buyer, rating=5, comment='Great quality')
        valid_review.full_clean()

        too_high = Review(product=product, buyer=self.buyer, rating=6, comment='Too high')
        with self.assertRaises(ValidationError) as ctx_high:
            too_high.full_clean()
        self.assertIn('rating', ctx_high.exception.message_dict)

        too_low = Review(product=product, buyer=self.buyer, rating=0, comment='Too low')
        with self.assertRaises(ValidationError) as ctx_low:
            too_low.full_clean()
        self.assertIn('rating', ctx_low.exception.message_dict)


class ProductGeoDiscoveryTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.category = Category.objects.create(name='Fruits', slug='fruits')

        self.near_farmer = User.objects.create_user(
            username='near_farmer',
            email='near@example.com',
            password='Password123!',
            first_name='Near',
            last_name='Farm',
            user_type='farmer',
            gender='male',
        )
        self.near_profile = FarmerProfile.objects.create(
            user=self.near_farmer,
            farm_name='Sahyadri Grapes',
            farm_size=Decimal('5.00'),
            location='Nashik, Maharashtra',
            latitude=Decimal('19.997500'),
            longitude=Decimal('73.789800'),
        )

        self.same_loc_farmer = User.objects.create_user(
            username='same_loc_farmer',
            email='sameloc@example.com',
            password='Password123!',
            first_name='Same',
            last_name='Loc',
            user_type='farmer',
            gender='female',
        )
        self.same_loc_profile = FarmerProfile.objects.create(
            user=self.same_loc_farmer,
            farm_name='Godavari Orchards',
            farm_size=Decimal('4.00'),
            location='Nashik, Maharashtra',
            latitude=Decimal('20.005000'),
            longitude=Decimal('73.795000'),
        )

        self.far_farmer = User.objects.create_user(
            username='far_farmer',
            email='far@example.com',
            password='Password123!',
            first_name='Far',
            last_name='Farm',
            user_type='farmer',
            gender='male',
        )
        self.far_profile = FarmerProfile.objects.create(
            user=self.far_farmer,
            farm_name='Konkan Mangoes',
            farm_size=Decimal('8.00'),
            location='Mumbai, Maharashtra',
            latitude=Decimal('19.076000'),
            longitude=Decimal('72.877700'),
        )

        self.nocoord_farmer = User.objects.create_user(
            username='nocoord_farmer',
            email='nocoord@example.com',
            password='Password123!',
            first_name='No',
            last_name='Coord',
            user_type='farmer',
            gender='male',
        )
        self.nocoord_profile = FarmerProfile.objects.create(
            user=self.nocoord_farmer,
            farm_name='Satara Herbs',
            farm_size=Decimal('2.00'),
            location='Satara, Maharashtra',
        )

        self.buyer = User.objects.create_user(
            username='geo_buyer',
            email='geobuyer@example.com',
            password='Password123!',
            first_name='Geo',
            last_name='Buyer',
            user_type='buyer',
            gender='female',
        )

        self.near_prod = Product.objects.create(
            farmer=self.near_farmer,
            category=self.category,
            name='Nashik Grapes',
            description='Fresh grapes',
            price='90.00',
            stock_quantity=25,
        )
        self.same_loc_prod = Product.objects.create(
            farmer=self.same_loc_farmer,
            category=self.category,
            name='Nashik Guava',
            description='Same district guava',
            price='70.00',
            stock_quantity=20,
        )
        self.far_prod = Product.objects.create(
            farmer=self.far_farmer,
            category=self.category,
            name='Alphonso Mango',
            description='Coastal mangoes',
            price='250.00',
            stock_quantity=15,
        )
        self.nocoord_prod = Product.objects.create(
            farmer=self.nocoord_farmer,
            category=self.category,
            name='Satara Mint',
            description='Fresh mint',
            price='20.00',
            stock_quantity=30,
        )

    def test_geo_distance_identical_coords_radius_sorting_and_privacy(self):
        # Exact match on near_farmer coords must clamp ACos safely to 0.0 and sort nearest first
        res = self.client.get(
            '/api/products/products/?lat=19.9975&lng=73.7898&ordering=distance'
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        rows = res.data['results']
        # nocoord_prod excluded when ordering=distance
        self.assertEqual([r['id'] for r in rows], [self.near_prod.id, self.same_loc_prod.id, self.far_prod.id])
        self.assertEqual(rows[0]['distance_km'], 0.0)
        self.assertLess(rows[1]['distance_km'], 5.0)
        self.assertGreater(rows[2]['distance_km'], 100.0)
        self.assertEqual(rows[0]['farm_location'], 'Nashik, Maharashtra')
        self.assertEqual(rows[0]['farm_name'], 'Sahyadri Grapes')
        # Privacy: raw coordinates must NOT be exposed on product serialization
        self.assertNotIn('latitude', rows[0])
        self.assertNotIn('longitude', rows[0])
        self.assertNotIn('farmer_latitude', rows[0])
        self.assertNotIn('farmer_longitude', rows[0])

        # Radius filter <= 50 km excludes far_prod (~140km) and nocoord_prod
        res_radius = self.client.get(
            '/api/products/products/?lat=19.9975&lng=73.7898&radius_km=50'
        )
        self.assertEqual(res_radius.status_code, status.HTTP_200_OK)
        self.assertEqual(
            {r['id'] for r in res_radius.data['results']},
            {self.near_prod.id, self.same_loc_prod.id},
        )

        # Default browse without radius/distance ordering retains no-coordinate products
        res_default = self.client.get('/api/products/products/')
        self.assertEqual(res_default.status_code, status.HTTP_200_OK)
        self.assertEqual(
            {r['id'] for r in res_default.data['results']},
            {self.near_prod.id, self.same_loc_prod.id, self.far_prod.id, self.nocoord_prod.id},
        )
        self.assertIsNone(res_default.data['results'][0]['distance_km'])

    def test_location_text_filter_and_invalid_geo_params(self):
        res_loc = self.client.get('/api/products/products/?location=nashik')
        self.assertEqual(res_loc.status_code, status.HTTP_200_OK)
        self.assertEqual(
            {r['id'] for r in res_loc.data['results']},
            {self.near_prod.id, self.same_loc_prod.id},
        )

        bad_queries = [
            '/api/products/products/?lat=19.99',
            '/api/products/products/?lng=73.78',
            '/api/products/products/?lat=95&lng=73.78',
            '/api/products/products/?lat=19.99&lng=181',
            '/api/products/products/?lat=abc&lng=73.78',
            '/api/products/products/?lat=19.99&lng=73.78&radius_km=-5',
            '/api/products/products/?radius_km=25',
            '/api/products/products/?ordering=distance',
        ]
        for url in bad_queries:
            res_bad = self.client.get(url)
            self.assertEqual(res_bad.status_code, status.HTTP_400_BAD_REQUEST, msg=url)

    def test_same_location_farmer_exclusion_removed(self):
        # Authenticated farmer in Nashik must still see same-district farmer products & details
        self.client.force_authenticate(user=self.near_farmer)
        res_list = self.client.get('/api/products/products/')
        self.assertEqual(res_list.status_code, status.HTTP_200_OK)
        self.assertIn(self.same_loc_prod.id, {r['id'] for r in res_list.data['results']})

        res_detail = self.client.get(f'/api/products/products/{self.same_loc_prod.slug}/')
        self.assertEqual(res_detail.status_code, status.HTTP_200_OK)

    def test_farmer_profile_coords_privacy_and_validation(self):
        # Public / buyer reading farmer profile does NOT receive raw lat/lng
        self.client.force_authenticate(user=self.buyer)
        res_buyer = self.client.get(f'/api/accounts/farmers/{self.near_profile.id}/')
        self.assertEqual(res_buyer.status_code, status.HTTP_200_OK)
        self.assertNotIn('latitude', res_buyer.data)
        self.assertNotIn('longitude', res_buyer.data)

        # Owning farmer CAN read and update paired valid coords, rejected on invalid bounds
        self.client.force_authenticate(user=self.near_farmer)
        res_owner = self.client.get(f'/api/accounts/farmers/{self.near_profile.id}/')
        self.assertEqual(res_owner.status_code, status.HTTP_200_OK)
        self.assertIn('latitude', res_owner.data)
        self.assertIn('longitude', res_owner.data)

        res_bad_lat = self.client.patch(
            f'/api/accounts/farmers/{self.near_profile.id}/',
            {'latitude': '95.000000', 'longitude': '73.789800'},
            format='json',
        )
        self.assertEqual(res_bad_lat.status_code, status.HTTP_400_BAD_REQUEST)

        res_half_pair = self.client.patch(
            f'/api/accounts/farmers/{self.near_profile.id}/',
            {'latitude': '19.500000', 'longitude': None},
            format='json',
        )
        self.assertEqual(res_half_pair.status_code, status.HTTP_400_BAD_REQUEST)


class AdminCategoryAndReviewModerationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.admin = User.objects.create_user(
            username='cat_admin',
            email='cat_admin@example.com',
            password='Password123!',
            user_type='admin',
            is_staff=True,
        )
        self.farmer = User.objects.create_user(
            username='cat_farmer',
            email='cat_farmer@example.com',
            password='Password123!',
            user_type='farmer',
        )
        self.buyer = User.objects.create_user(
            username='cat_buyer',
            email='cat_buyer@example.com',
            password='Password123!',
            user_type='buyer',
        )
        self.other_buyer = User.objects.create_user(
            username='cat_buyer2',
            email='cat_buyer2@example.com',
            password='Password123!',
            user_type='buyer',
        )
        self.category = Category.objects.create(
            name='Leafy Greens',
            slug='leafy-greens',
            description='Spinach and greens',
            is_active=True,
        )
        self.product = Product.objects.create(
            farmer=self.farmer,
            category=self.category,
            name='Fresh Palak',
            description='Green palak',
            price=Decimal('35.00'),
            stock_quantity=25,
        )
        self.review = Review.objects.create(
            product=self.product,
            buyer=self.buyer,
            rating=2,
            comment='Spam link https://bad.example',
        )

    def test_category_admin_lifecycle_validation_and_audit(self):
        from unittest.mock import patch
        from accounts.models import AdminAuditLog

        # Duplicate name (case-insensitive) & invalid name rejected cleanly with 400
        self.client.force_authenticate(user=self.admin)
        self.assertEqual(
            self.client.post('/api/products/categories/', {'name': 'leafy greens'}).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.post('/api/products/categories/', {'name': '!!!'}).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Create category logs AdminAuditLog
        res_create = self.client.post(
            '/api/products/categories/',
            {'name': 'Seasonal Fruits', 'description': 'Fresh seasonal produce'},
            format='json',
        )
        self.assertEqual(res_create.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res_create.data['slug'], 'seasonal-fruits')
        self.assertTrue(AdminAuditLog.objects.filter(action='category.create', target_type='category').exists())

        # Hard DELETE is blocked for Admins (405) to preserve product references (non-admins get 403 in test_rbac)
        self.assertEqual(
            self.client.delete(f'/api/products/categories/{self.category.slug}/').status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

        # Deactivate category hides from public/buyer/farmer, preserves product link, stays visible to Admin
        res_deact = self.client.post(
            f'/api/products/categories/{self.category.slug}/deactivate/',
            {'reason': 'Seasonal pause'},
            format='json',
        )
        self.assertEqual(res_deact.status_code, status.HTTP_200_OK)
        self.assertFalse(res_deact.data['is_active'])
        self.product.refresh_from_db()
        self.assertEqual(self.product.category_id, self.category.id)
        self.assertTrue(AdminAuditLog.objects.filter(action='category.deactivate', target_id=self.category.id).exists())

        # Duplicate deactivate -> 409
        self.assertEqual(
            self.client.post(f'/api/products/categories/{self.category.slug}/deactivate/', {}, format='json').status_code,
            status.HTTP_409_CONFLICT,
        )

        # Public/buyer cannot see inactive category in list or detail
        for non_admin in (None, self.buyer, self.farmer):
            self.client.force_authenticate(user=non_admin)
            expected_perm = (
                status.HTTP_401_UNAUTHORIZED
                if non_admin is None
                else status.HTTP_403_FORBIDDEN
            )
            res_pub_list = self.client.get('/api/products/categories/')
            self.assertNotIn(self.category.slug, {c['slug'] for c in res_pub_list.data['results']})
            self.assertEqual(
                self.client.get(f'/api/products/categories/{self.category.slug}/').status_code,
                status.HTTP_404_NOT_FOUND,
            )
            self.assertEqual(
                self.client.post(f'/api/products/categories/{self.category.slug}/activate/').status_code,
                expected_perm,
            )

        # Admin sees inactive categories via filter and can restore them
        self.client.force_authenticate(user=self.admin)
        res_inact = self.client.get('/api/products/categories/?is_active=false')
        self.assertEqual([c['slug'] for c in res_inact.data['results']], [self.category.slug])

        res_act = self.client.post(
            f'/api/products/categories/{self.category.slug}/activate/',
            {'reason': 'Restoring greens'},
            format='json',
        )
        self.assertEqual(res_act.status_code, status.HTTP_200_OK)
        self.assertTrue(res_act.data['is_active'])
        self.assertTrue(AdminAuditLog.objects.filter(action='category.activate', target_id=self.category.id).exists())

        # Audit failure rolls back category state change cleanly
        with patch('products.views.AdminAuditService.record', side_effect=RuntimeError('Audit write failure')):
            with self.assertRaises(RuntimeError):
                self.client.post(
                    f'/api/products/categories/{self.category.slug}/deactivate/',
                    {'reason': 'Should roll back'},
                    format='json',
                )
        self.category.refresh_from_db()
        self.assertTrue(self.category.is_active)

    def test_admin_review_moderation_and_ownership_protection(self):
        from accounts.models import AdminAuditLog

        # Non-admins cannot access admin review moderation endpoints
        for caller, expected in ((None, status.HTTP_401_UNAUTHORIZED), (self.buyer, status.HTTP_403_FORBIDDEN), (self.farmer, status.HTTP_403_FORBIDDEN)):
            self.client.force_authenticate(user=caller)
            self.assertEqual(self.client.get('/api/products/admin/reviews/').status_code, expected)
            self.assertEqual(
                self.client.post(f'/api/products/admin/reviews/{self.review.id}/remove/', {'reason': 'Attempt'}, format='json').status_code,
                expected,
            )

        # Other buyer cannot edit/delete buyer's review; owning buyer still can read/edit
        self.client.force_authenticate(user=self.other_buyer)
        self.assertEqual(
            self.client.delete(f'/api/products/products/{self.product.slug}/reviews/{self.review.id}/').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Admin lists and removes review with mandatory >= 5 char reason & audit log
        self.client.force_authenticate(user=self.admin)
        res_list = self.client.get('/api/products/admin/reviews/?rating=2&search=Spam')
        self.assertEqual(res_list.status_code, status.HTTP_200_OK)
        self.assertEqual(res_list.data['count'], 1)

        self.assertEqual(
            self.client.post(f'/api/products/admin/reviews/{self.review.id}/remove/', {'reason': 'no'}, format='json').status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        res_rem = self.client.post(
            f'/api/products/admin/reviews/{self.review.id}/remove/',
            {'reason': 'Unsolicited spam advertisement'},
            format='json',
        )
        self.assertEqual(res_rem.status_code, status.HTTP_200_OK)
        self.assertFalse(Review.objects.filter(pk=self.review.id).exists())
        self.assertTrue(AdminAuditLog.objects.filter(action='review.delete', target_id=self.review.id).exists())
