from itertools import count

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.utils.text import slugify
from rest_framework import serializers
from rest_framework.serializers import HyperlinkedModelSerializer

from apps.courses.serializers import ClassGroupSyllabusSerializer
from apps.users.models import User, ClassGroup, Membership


EMAIL_ALREADY_USED = 'Cette adresse e-mail est déjà utilisée.'
EMAIL_MAX_LENGTH = User._meta.get_field('username').max_length


def validate_account_email(email, user=None):
    email = User.normalize_username(email.lower())
    users = User.objects.filter(email__iexact=email)
    if user is not None:
        users = users.exclude(pk=user.pk)
    if users.exists():
        raise serializers.ValidationError(EMAIL_ALREADY_USED)
    return email


class MembershipSerializer(HyperlinkedModelSerializer):
    class Meta:
        model = Membership
        fields = ['url', 'id', 'user', 'class_group', 'user_status']


class UserSerializer(HyperlinkedModelSerializer):
    class_groups = MembershipSerializer(source="class_group_links", many=True, read_only=True)
    email = serializers.EmailField(required=False, max_length=EMAIL_MAX_LENGTH)

    class Meta:
        model = User
        fields = ['url', 'id', 'username', 'first_name', 'last_name', 'email', 'groups', 'class_groups']

    def validate_email(self, email):
        return validate_account_email(email, self.instance)


class AccountRegistrationSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(max_length=EMAIL_MAX_LENGTH)
    password = serializers.CharField(write_only=True, trim_whitespace=False, max_length=128)

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name', 'password']
        read_only_fields = ['username']
        extra_kwargs = {
            'first_name': {'required': True, 'allow_blank': False},
            'last_name': {'required': True, 'allow_blank': False},
        }

    def validate_email(self, email):
        return validate_account_email(email)

    def validate(self, attrs):
        user = User(**{field: value for field, value in attrs.items() if field != 'password'})
        try:
            validate_password(attrs['password'], user=user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({'password': exc.messages}) from exc
        return attrs

    def create(self, validated_data):
        first_name = validated_data['first_name']
        last_name = validated_data['last_name']
        first = slugify(first_name) or slugify(first_name, allow_unicode=True) or 'prenom'
        last = slugify(last_name) or slugify(last_name, allow_unicode=True) or 'nom'
        max_length = User._meta.get_field('username').max_length
        base = f'{first[:max_length // 2]}.{last}'
        email = validated_data['email']

        for index in count(1):
            suffix = f'.{index}' if index > 1 else ''
            username = f'{base[:max_length - len(suffix)]}{suffix}'
            if User.objects.filter(username=username).exists():
                continue
            try:
                with transaction.atomic():
                    return User.objects.create_user(username=username, **validated_data, role=User.Role.STUDENT)
            except IntegrityError as exc:
                if User.objects.filter(email__iexact=email).exists():
                    raise serializers.ValidationError({'email': EMAIL_ALREADY_USED}) from exc
                if not User.objects.filter(username=username).exists():
                    raise


class ClassGroupSerializer(HyperlinkedModelSerializer):
    syllabus = ClassGroupSyllabusSerializer(source="syllabus_links", many=True, read_only=True)
    users = MembershipSerializer(source="user_links", many=True, read_only=True)
    class Meta:
        model = ClassGroup
        fields = ['url', 'id', 'class_name', 'academic_year', 'users', 'syllabus', 'join_code']
