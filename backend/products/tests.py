from decimal import Decimal
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.test import TestCase
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from accounts.models import FarmerProfile
from crops.models import CropGrowth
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


class BuyerDiscoveryAndSavedTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.buyer = User.objects.create_user(
            username='disc_buyer',
            email='disc_buyer@example.com',
            password='Password123!',
            user_type='buyer',
        )
        self.other_buyer = User.objects.create_user(
            username='disc_buyer2',
            email='disc_buyer2@example.com',
            password='Password123!',
            user_type='buyer',
        )
        self.verified_farmer = User.objects.create_user(
            username='disc_vfarmer',
            email='disc_vfarmer@example.com',
            password='Password123!',
            user_type='farmer',
            first_name='Verified',
            last_name='Grower',
        )
        self.verified_profile = FarmerProfile.objects.create(
            user=self.verified_farmer,
            farm_name='Sahyadri Verified Greens',
            farm_size=Decimal('5.00'),
            location='Nashik',
            verification_status='verified',
            organic_certified=True,
        )
        self.pending_farmer = User.objects.create_user(
            username='disc_pfarmer',
            email='disc_pfarmer@example.com',
            password='Password123!',
            user_type='farmer',
        )
        self.pending_profile = FarmerProfile.objects.create(
            user=self.pending_farmer,
            farm_name='Konkan Mango Orchard',
            farm_size=Decimal('3.00'),
            location='Ratnagiri',
            verification_status='pending',
        )
        self.suspended_farmer = User.objects.create_user(
            username='disc_sfarmer',
            email='disc_sfarmer@example.com',
            password='Password123!',
            user_type='farmer',
            is_active=False,
        )
        self.suspended_profile = FarmerProfile.objects.create(
            user=self.suspended_farmer,
            farm_name='Suspended Farm',
            farm_size=Decimal('2.00'),
            location='Satara',
        )
        self.cat = Category.objects.create(name='Discovery Veg', slug='discovery-veg', is_active=True)

        self.p_cheap_top = Product.objects.create(
            farmer=self.verified_farmer,
            category=self.cat,
            name='Organic Ridge Gourd',
            description='Fresh heirloom gourd',
            price=Decimal('40.00'),
            stock_quantity=25,
            is_organic=True,
            is_available=True,
        )
        self.p_mid = Product.objects.create(
            farmer=self.pending_farmer,
            category=self.cat,
            name='Alphonso Prebook Lot',
            description='Upcoming harvest',
            price=Decimal('180.00'),
            stock_quantity=0,
            is_organic=False,
            is_available=True,
        )
        self.growth_mid = CropGrowth.objects.create(
            farmer=self.pending_farmer,
            product=self.p_mid,
            stage='GROWING',
            sowing_date=timezone.localdate(),
            expected_harvest_date=timezone.localdate(),
            expected_quantity=Decimal('50.00'),
            available_quantity=Decimal('20.00'),
        )
        self.p_suspended = Product.objects.create(
            farmer=self.suspended_farmer,
            category=self.cat,
            name='Hidden Suspended Produce',
            description='Should not list',
            price=Decimal('55.00'),
            stock_quantity=10,
            is_available=True,
        )
        self.p_unavailable = Product.objects.create(
            farmer=self.verified_farmer,
            category=self.cat,
            name='Unlisted Harvest',
            description='Paused',
            price=Decimal('75.00'),
            stock_quantity=5,
            is_available=False,
        )
        Review.objects.create(product=self.p_cheap_top, buyer=self.buyer, rating=5, comment='Excellent quality!')
        Review.objects.create(product=self.p_mid, buyer=self.other_buyer, rating=3, comment='Okay quality.')

    def test_discovery_filters_rating_sort_and_excludes_inactive_farmers(self):
        # Unauthenticated public discovery excludes suspended farmer & unavailable product
        res = self.client.get('/api/products/products/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        ids = {r['id'] for r in res.data['results']}
        self.assertEqual(ids, {self.p_cheap_top.id, self.p_mid.id})
        self.assertTrue(
            next(r for r in res.data['results'] if r['id'] == self.p_cheap_top.id)['is_farmer_verified']
        )
        self.assertFalse(
            next(r for r in res.data['results'] if r['id'] == self.p_mid.id)['is_farmer_verified']
        )

        # Price range + verified_farmer + min_rating + ordering=-rating
        res_filtered = self.client.get(
            '/api/products/products/?min_price=30&max_price=100&verified_farmer=true&min_rating=4&ordering=-rating'
        )
        self.assertEqual(res_filtered.status_code, status.HTTP_200_OK)
        self.assertEqual([r['id'] for r in res_filtered.data['results']], [self.p_cheap_top.id])

        # Availability split: in_stock vs prebook
        res_stock = self.client.get('/api/products/products/?availability=in_stock')
        self.assertEqual([r['id'] for r in res_stock.data['results']], [self.p_cheap_top.id])

        res_prebook = self.client.get('/api/products/products/?availability=prebook')
        self.assertEqual([r['id'] for r in res_prebook.data['results']], [self.p_mid.id])

        # Invalid filter query params rejected with 400
        for bad in (
            '/api/products/products/?min_price=-1',
            '/api/products/products/?min_price=200&max_price=50',
            '/api/products/products/?min_rating=6',
            '/api/products/products/?availability=bogus',
        ):
            self.assertEqual(self.client.get(bad).status_code, status.HTTP_400_BAD_REQUEST, msg=bad)

    def test_saved_products_and_farms_lifecycle_rbac_and_isolation(self):
        from accounts.models import SavedFarmer
        from products.models import SavedProduct

        # Unauthenticated rejected (401)
        self.assertEqual(
            self.client.post(f'/api/products/products/{self.p_cheap_top.slug}/save/').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(self.client.get('/api/products/products/saved/').status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(
            self.client.post(f'/api/accounts/farmers/{self.verified_profile.id}/save/').status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        # Farmer blocked from buyer save/saved endpoints (403)
        self.client.force_authenticate(user=self.verified_farmer)
        self.assertEqual(
            self.client.post(f'/api/products/products/{self.p_mid.slug}/save/').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post(f'/api/accounts/farmers/{self.pending_profile.id}/save/').status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(self.client.get('/api/products/products/saved/').status_code, status.HTTP_403_FORBIDDEN)

        # Buyer cannot save unavailable, suspended, or nonexistent targets (404)
        self.client.force_authenticate(user=self.buyer)
        for bad_target in (
            f'/api/products/products/{self.p_unavailable.slug}/save/',
            f'/api/products/products/{self.p_suspended.slug}/save/',
            '/api/products/products/does-not-exist/save/',
            f'/api/accounts/farmers/{self.suspended_profile.id}/save/',
            '/api/accounts/farmers/999999/save/',
        ):
            self.assertEqual(self.client.post(bad_target).status_code, status.HTTP_404_NOT_FOUND, msg=bad_target)

        # Buyer saves product + farm (201 then 200 idempotent, single DB record each)
        res_sp1 = self.client.post(f'/api/products/products/{self.p_cheap_top.slug}/save/')
        self.assertEqual(res_sp1.status_code, status.HTTP_201_CREATED)
        res_sp2 = self.client.post(f'/api/products/products/{self.p_cheap_top.slug}/save/')
        self.assertEqual(res_sp2.status_code, status.HTTP_200_OK)
        self.assertTrue(res_sp2.data['already_saved'])
        self.assertEqual(SavedProduct.objects.filter(buyer=self.buyer, product=self.p_cheap_top).count(), 1)

        res_sf1 = self.client.post(f'/api/accounts/farmers/{self.verified_profile.id}/save/')
        self.assertEqual(res_sf1.status_code, status.HTTP_201_CREATED)
        res_sf2 = self.client.post(f'/api/accounts/farmers/{self.verified_profile.id}/save/')
        self.assertEqual(res_sf2.status_code, status.HTTP_200_OK)
        self.assertEqual(SavedFarmer.objects.filter(buyer=self.buyer, farmer_profile=self.verified_profile).count(), 1)

        # Paginated /saved/ lists return saved records with is_saved=True scoped only to caller
        res_saved_p = self.client.get('/api/products/products/saved/')
        self.assertEqual(res_saved_p.status_code, status.HTTP_200_OK)
        self.assertEqual(res_saved_p.data['count'], 1)
        self.assertTrue(res_saved_p.data['results'][0]['is_saved'])

        res_saved_f = self.client.get('/api/accounts/farmers/saved/')
        self.assertEqual(res_saved_f.status_code, status.HTTP_200_OK)
        self.assertEqual(res_saved_f.data['count'], 1)
        self.assertTrue(res_saved_f.data['results'][0]['is_saved'])

        # Another buyer sees 0 saved items and is_saved=False
        self.client.force_authenticate(user=self.other_buyer)
        self.assertEqual(self.client.get('/api/products/products/saved/').data['count'], 0)
        self.assertEqual(self.client.get('/api/accounts/farmers/saved/').data['count'], 0)
        res_other_list = self.client.get('/api/products/products/')
        self.assertFalse(any(r['is_saved'] for r in res_other_list.data['results']))

        # Original buyer can still unsave even if target product is paused/unlisted (DELETE + unsave idempotent)
        self.p_cheap_top.is_available = False
        self.p_cheap_top.save(update_fields=['is_available'])
        self.client.force_authenticate(user=self.buyer)
        # Deactivated product no longer appears in active saved results
        self.assertEqual(self.client.get('/api/products/products/saved/').data['count'], 0)
        self.assertEqual(
            self.client.delete(f'/api/products/products/{self.p_cheap_top.slug}/save/').status_code,
            status.HTTP_200_OK,
        )
        # Repeated unsave succeeds cleanly
        self.assertEqual(
            self.client.post(f'/api/products/products/{self.p_cheap_top.slug}/unsave/').status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(SavedProduct.objects.filter(buyer=self.buyer).count(), 0)
        self.assertEqual(
            self.client.delete(f'/api/accounts/farmers/{self.verified_profile.id}/save/').status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(SavedFarmer.objects.filter(buyer=self.buyer).count(), 0)

    def test_farmer_discovery_privacy_validation_and_duplicate_db_constraints(self):
        from django.db import IntegrityError, transaction
        from accounts.models import SavedFarmer
        from products.models import SavedProduct

        self.verified_profile.latitude = Decimal('19.997500')
        self.verified_profile.longitude = Decimal('73.789800')
        self.verified_profile.verification_notes = 'Internal KYC notes'
        self.verified_profile.save(update_fields=['latitude', 'longitude', 'verification_notes'])

        # Public farmer discovery excludes suspended farmer & strips private fields
        res_list = self.client.get('/api/accounts/farmers/?verified_only=true&organic_certified=true')
        self.assertEqual(res_list.status_code, status.HTTP_200_OK)
        rows = res_list.data['results']
        self.assertEqual([r['id'] for r in rows], [self.verified_profile.id])
        self.assertTrue(rows[0]['is_farmer_verified'])
        for private_key in ('latitude', 'longitude', 'verification_notes', 'verification_status', 'verified_by'):
            self.assertNotIn(private_key, rows[0])

        # Invalid query parameters on /accounts/farmers/ reject cleanly with 400 (never 500)
        for bad_url in (
            '/api/accounts/farmers/?user=not-an-int',
            '/api/accounts/farmers/?verified_only=maybe',
            '/api/accounts/farmers/?organic_certified=invalid',
        ):
            self.assertEqual(self.client.get(bad_url).status_code, status.HTTP_400_BAD_REQUEST, msg=bad_url)

        # Category name search works on /api/products/products/
        res_cat_search = self.client.get('/api/products/products/?search=Discovery%20Veg')
        self.assertEqual(res_cat_search.status_code, status.HTTP_200_OK)
        self.assertEqual(res_cat_search.data['count'], 2)

        # Database unique constraints reject duplicate SavedProduct and SavedFarmer inserts
        SavedProduct.objects.create(buyer=self.buyer, product=self.p_cheap_top)
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                SavedProduct.objects.create(buyer=self.buyer, product=self.p_cheap_top)

        SavedFarmer.objects.create(buyer=self.buyer, farmer_profile=self.verified_profile)
        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                SavedFarmer.objects.create(buyer=self.buyer, farmer_profile=self.verified_profile)

        # Saved farmers endpoint omits private coordinates and verification notes
        self.client.force_authenticate(user=self.buyer)
        res_saved_f = self.client.get('/api/accounts/farmers/saved/')
        self.assertEqual(res_saved_f.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res_saved_f.data['results']), 1)
        for private_key in ('latitude', 'longitude', 'verification_notes', 'verification_status', 'verified_by'):
            self.assertNotIn(private_key, res_saved_f.data['results'][0])


class FarmerInventoryLotPrecisionTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.farmer = User.objects.create_user(
            username='inv_farmer',
            email='inv_farmer@example.com',
            password='Password123!',
            user_type='farmer',
        )
        self.other_farmer = User.objects.create_user(
            username='inv_farmer2',
            email='inv_farmer2@example.com',
            password='Password123!',
            user_type='farmer',
        )
        self.buyer = User.objects.create_user(
            username='inv_buyer',
            email='inv_buyer@example.com',
            password='Password123!',
            user_type='buyer',
        )
        self.category = Category.objects.create(name='Lot Greens', slug='lot-greens', is_active=True)
        self.product = Product.objects.create(
            farmer=self.farmer,
            category=self.category,
            name='Hydroponic Spinach',
            description='Crisp baby spinach',
            price=Decimal('65.00'),
            stock_quantity=10,
            low_stock_threshold=4,
            harvest_grade='grade_a',
            shelf_life_days=3,
            storage_tip='Refrigerate at 4°C',
            harvest_lot_code='LOT-2026-A1',
            is_available=True,
        )

    def test_quick_restock_history_duplicate_rbac_and_threshold_privacy(self):
        from crops.models import Waitlist
        from notifications.models import Notification
        from products.models import InventoryAdjustment

        # Public & Buyer do NOT see private low_stock_threshold, while seeing public freshness metadata
        res_public = self.client.get(f'/api/products/products/{self.product.slug}/')
        self.assertEqual(res_public.status_code, status.HTTP_200_OK)
        self.assertNotIn('low_stock_threshold', res_public.data)
        self.assertEqual(res_public.data['harvest_grade'], 'grade_a')
        self.assertEqual(res_public.data['shelf_life_days'], 3)
        self.assertEqual(res_public.data['harvest_lot_code'], 'LOT-2026-A1')

        # Cross-farmer and Buyer blocked from quick-restock, duplicate, and inventory-history (403)
        for caller in (self.buyer, self.other_farmer):
            self.client.force_authenticate(user=caller)
            self.assertEqual(
                self.client.post(
                    f'/api/products/products/{self.product.slug}/quick-restock/',
                    {'add_quantity': 5},
                    format='json',
                ).status_code,
                status.HTTP_403_FORBIDDEN,
            )
            self.assertEqual(
                self.client.post(
                    f'/api/products/products/{self.product.slug}/duplicate/',
                    {},
                    format='json',
                ).status_code,
                status.HTTP_403_FORBIDDEN,
            )
            self.assertEqual(
                self.client.get(f'/api/products/products/{self.product.slug}/inventory-history/').status_code,
                status.HTTP_403_FORBIDDEN,
            )

        # Attach active waitlist so restock safely enqueues notification on commit
        growth = CropGrowth.objects.create(
            farmer=self.farmer,
            product=self.product,
            stage='HARVESTED',
            sowing_date=timezone.localdate(),
            expected_harvest_date=timezone.localdate(),
            expected_quantity=Decimal('20.00'),
            available_quantity=Decimal('0.00'),
        )
        Waitlist.objects.create(buyer=self.buyer, crop_growth=growth, quantity=Decimal('5.00'), notified=False)

        # Owning farmer sees low_stock_threshold & executes quick-restock cleanly
        self.client.force_authenticate(user=self.farmer)
        res_owner = self.client.get(f'/api/products/products/{self.product.slug}/')
        self.assertEqual(res_owner.data['low_stock_threshold'], 4)

        with self.captureOnCommitCallbacks(execute=True):
            res_restock = self.client.post(
                f'/api/products/products/{self.product.slug}/quick-restock/',
                {
                    'add_quantity': 12,
                    'harvest_lot_code': 'LOT-2026-A2',
                    'shelf_life_days': 4,
                    'low_stock_threshold': 6,
                    'reason': 'morning_harvest',
                },
                format='json',
            )
        self.assertEqual(res_restock.status_code, status.HTTP_200_OK)
        self.assertEqual(res_restock.data['stock_quantity'], 22)
        self.assertEqual(res_restock.data['harvest_lot_code'], 'LOT-2026-A2')
        self.assertEqual(res_restock.data['low_stock_threshold'], 6)
        self.assertEqual(res_restock.data['last_adjustment']['delta'], 12)
        self.assertEqual(res_restock.data['last_adjustment']['reason'], 'morning_harvest')
        self.assertTrue(InventoryAdjustment.objects.filter(product=self.product, delta=12).exists())
        self.assertTrue(Notification.objects.filter(user=self.buyer, notification_type='buyer_alert').exists())

        # Negative resulting stock rejected with 400 without corrupting stock
        res_neg = self.client.post(
            f'/api/products/products/{self.product.slug}/quick-restock/',
            {'add_quantity': -100},
            format='json',
        )
        self.assertEqual(res_neg.status_code, status.HTTP_400_BAD_REQUEST)
        self.product.refresh_from_db()
        self.assertEqual(self.product.stock_quantity, 22)

        # Inventory history returns adjustment entries
        res_hist = self.client.get(f'/api/products/products/{self.product.slug}/inventory-history/')
        self.assertEqual(res_hist.status_code, status.HTTP_200_OK)
        hist_rows = res_hist.data.get('results', res_hist.data)
        self.assertEqual(hist_rows[0]['delta'], 12)

        # Duplicate creates hidden zero-stock draft by default with unique slug and cloned metadata
        res_dup = self.client.post(
            f'/api/products/products/{self.product.slug}/duplicate/',
            {},
            format='json',
        )
        self.assertEqual(res_dup.status_code, status.HTTP_201_CREATED)
        self.assertNotEqual(res_dup.data['slug'], self.product.slug)
        self.assertEqual(res_dup.data['stock_quantity'], 0)
        self.assertFalse(res_dup.data['is_available'])
        self.assertEqual(res_dup.data['harvest_grade'], 'grade_a')
        self.assertEqual(res_dup.data['storage_tip'], 'Refrigerate at 4°C')


class MandiPriceBenchmarkTests(TestCase):
    """P7-MND-01 tests: Admin CRUD/CSV audit, strict unit matching, and Buyer/Farmer comparison."""

    def setUp(self):
        self.client = APIClient()
        self.cat = Category.objects.create(name='Mandi Vegetables', slug='mandi-veg', is_active=True)
        self.admin = User.objects.create_user(
            username='mnd_admin', email='mnd_admin@test.com', password='Password123!', user_type='admin'
        )
        self.farmer = User.objects.create_user(
            username='mnd_farmer', email='mnd_farmer@test.com', password='Password123!', user_type='farmer'
        )
        self.buyer = User.objects.create_user(
            username='mnd_buyer', email='mnd_buyer@test.com', password='Password123!', user_type='buyer'
        )
        self.tomato_kg = Product.objects.create(
            farmer=self.farmer,
            category=self.cat,
            name='Red Tomato',
            description='Farm tomato.',
            price=Decimal('36.00'),
            unit='kg',
            stock_quantity=25,
            is_available=True,
        )
        self.tomato_dozen = Product.objects.create(
            farmer=self.farmer,
            category=self.cat,
            name='Tomato Pack Dozen',
            description='Dozen pack.',
            price=Decimal('90.00'),
            unit='dozen',
            stock_quantity=10,
            is_available=True,
        )

    def test_mandi_csv_import_rbac_unit_matching_and_audit(self):
        csv_body = (
            "commodity_name,market_name,state,unit,min_price,modal_price,max_price,reference_date,source_label\n"
            "Red Tomato,Pune APMC,Maharashtra,kg,30.00,40.00,48.00,2026-04-12,Pune Reference Benchmark\n"
        )
        # Non-admin blocked from CSV import and create
        self.client.force_authenticate(user=self.farmer)
        self.assertEqual(
            self.client.post('/api/products/mandi-benchmarks/import-csv/', {'csv_content': csv_body}, format='json').status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Admin imports CSV -> creates audited benchmark
        self.client.force_authenticate(user=self.admin)
        imp_res = self.client.post('/api/products/mandi-benchmarks/import-csv/', {'csv_content': csv_body}, format='json')
        self.assertEqual(imp_res.status_code, status.HTTP_200_OK)
        self.assertEqual(imp_res.data['imported'], 1)
        from accounts.models import AdminAuditLog
        self.assertTrue(AdminAuditLog.objects.filter(action='mandi.import_csv').exists())

        # Matching kg product compares cleanly (36 vs 40 = -10.0% below_mandi)
        self.client.force_authenticate(user=self.buyer)
        cmp_ok = self.client.get(f'/api/products/products/{self.tomato_kg.slug}/mandi-comparison/')
        self.assertEqual(cmp_ok.status_code, status.HTTP_200_OK)
        self.assertTrue(cmp_ok.data['comparable'])
        self.assertEqual(cmp_ok.data['delta_percent'], -10.0)
        self.assertEqual(cmp_ok.data['price_position'], 'below_mandi')
        self.assertEqual(cmp_ok.data['source_label'], 'Pune Reference Benchmark')

        # Mismatched unit product (dozen vs kg) must NOT report comparable=True
        cmp_mismatch = self.client.get(f'/api/products/products/{self.tomato_dozen.slug}/mandi-comparison/')
        self.assertEqual(cmp_mismatch.status_code, status.HTTP_200_OK)
        self.assertFalse(cmp_mismatch.data['comparable'])

        # Re-importing CSV with updated prices for the same unique key must upsert (updated=1)
        from .models import MandiPriceBenchmark
        self.client.force_authenticate(user=self.admin)
        updated_csv = (
            "commodity_name,market_name,state,unit,min_price,modal_price,max_price,reference_date,source_label\n"
            "Red Tomato,Pune APMC,Maharashtra,kg,32.00,45.00,52.00,2026-04-12,Pune Reference Benchmark\n"
        )
        reimp_res = self.client.post('/api/products/mandi-benchmarks/import-csv/', {'csv_content': updated_csv}, format='json')
        self.assertEqual(reimp_res.status_code, status.HTTP_200_OK)
        self.assertEqual(reimp_res.data['imported'], 0)
        self.assertEqual(reimp_res.data['updated'], 1)
        bm = MandiPriceBenchmark.objects.get(commodity_name='Red Tomato', market_name='Pune APMC', unit='kg')
        self.assertEqual(bm.modal_price, Decimal('45.00'))
