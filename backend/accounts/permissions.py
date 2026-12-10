from rest_framework import permissions


def is_admin_user(user) -> bool:
    """
    Canonical admin check across Farmket backend:
    returns True for authenticated Django staff or explicit user_type == 'admin' accounts.
    """
    return bool(
        user
        and getattr(user, 'is_authenticated', False)
        and (getattr(user, 'is_staff', False) or getattr(user, 'user_type', None) == 'admin')
    )


class IsFarmer(permissions.BasePermission):
    """
    Allows access only to authenticated users with user_type == 'farmer'.
    """
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.user_type == 'farmer')


class IsBuyer(permissions.BasePermission):
    """
    Allows access only to authenticated users with user_type == 'buyer'.
    """
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.user_type == 'buyer')


class IsAdminUser(permissions.BasePermission):
    """
    Allows access only to authenticated platform administrators (is_staff or user_type == 'admin').
    """
    def has_permission(self, request, view):
        return is_admin_user(request.user)


class IsProfileOwnerOrAdminOrReadOnly(permissions.BasePermission):
    """
    Allows public read access; restricts writes to the owning user or platform admin.
    """
    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True
        if is_admin_user(request.user):
            return True
        return getattr(obj, 'user', None) == request.user


class IsOwnerOrAdmin(permissions.BasePermission):
    """
    Restricts read and write access strictly to the owning user or platform admin.
    """
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated)

    def has_object_permission(self, request, view, obj):
        if is_admin_user(request.user):
            return True
        return getattr(obj, 'user', None) == request.user
