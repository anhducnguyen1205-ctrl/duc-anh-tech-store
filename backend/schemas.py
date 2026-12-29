"""API input models."""
from datetime import date
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field, model_validator


class RegisterRequest(BaseModel):
    full_name: str
    email: str
    phone: str
    password: str
    address: Optional[str] = ""


class LoginRequest(BaseModel):
    identifier: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    password: str


class AddressArea(BaseModel):
    code: int | str
    name: str = Field(min_length=1)
    fromApi: Optional[bool] = None


class AddressDetails(BaseModel):
    province: AddressArea
    district: Optional[AddressArea] = None
    ward: AddressArea
    street: str = Field(min_length=1)
    deliveryNote: str = ""
    useOldAddress: bool


class ProfileUpdateRequest(BaseModel):
    full_name: str
    phone: str
    address: Optional[str] = ""
    address_details: Optional[AddressDetails] = None


class ChangePasswordRequest(BaseModel):
    current_password: Optional[str] = None
    old_password: Optional[str] = None
    new_password: str


class ForgotPasswordRequest(BaseModel):
    email: Optional[str] = None
    identifier: Optional[str] = None


class VerifyOtpRequest(BaseModel):
    email: str
    otp_code: Optional[str] = None
    otp: Optional[str] = None


class ResetPasswordRequest(BaseModel):
    email: str
    otp_code: Optional[str] = None
    otp: Optional[str] = None
    new_password: str


class ProductColor(BaseModel):
    id: Optional[str] = Field(default=None, pattern=r"^[0-9a-f]{32}$")
    name: str = Field(min_length=1, max_length=50)
    stock: int = Field(strict=True, ge=0, le=2147483647)
    images: List[str] = Field(min_length=1, max_length=3)


class ProductPayload(BaseModel):
    colors: Optional[List[ProductColor]] = None
    color_revision: Optional[int] = Field(default=None, ge=0)
    name: str
    category: str
    price: int = Field(ge=0)
    original_price: Optional[int] = Field(default=None, ge=0)
    stock: int = Field(ge=0, default=10)
    expected_stock: Optional[int] = Field(default=None, ge=0)
    warranty_months: Optional[int] = Field(default=None, strict=True, ge=0, le=32767)
    warranty_test_days: Optional[int] = Field(default=None, strict=True, ge=1, le=32767)
    image: Optional[str] = ""
    image_url: Optional[str] = None
    video_url: Optional[str] = Field(default=None, max_length=2048)
    gallery_images: List[str] = Field(default_factory=list)
    images: Optional[List[str]] = None
    description: Optional[str] = ""
    specs: List[str] = Field(default_factory=list)
    highlights: Optional[List[str]] = None
    use_cases: List[str] = Field(default_factory=list)
    is_featured: bool = False

    @model_validator(mode="after")
    def check_warranty_unit(self):
        if self.warranty_months is not None and self.warranty_test_days is not None:
            raise ValueError("Chỉ chọn một thời hạn bảo hành hoặc bao test.")
        return self


class FeaturedTogglePayload(BaseModel):
    is_featured: Optional[bool] = None


class ReviewCreateRequest(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: Optional[str] = ""


class OrderItemInput(BaseModel):
    color_ids: Dict[int, str] = Field(default_factory=dict)
    product_id: int
    quantity: int = Field(gt=0)
    chat_event_id: Optional[str] = None


class OrderCreateRequest(BaseModel):
    customer_name: str
    customer_phone: str
    customer_email: Optional[str] = ""
    delivery_method: str = "delivery"
    shipping_type: Optional[str] = None
    expected_delivery_date: Optional[date] = None
    shipping_address: Optional[str] = ""
    payment_method: str = "cod"
    voucher_code: Optional[str] = None
    expected_total: Optional[int] = Field(default=None, ge=0)
    note: Optional[str] = ""
    items: List[OrderItemInput]


class OrderStatusUpdateRequest(BaseModel):
    status: str


class TransferReconciliation(BaseModel):
    received: bool = Field(strict=True)


class UserRoleUpdateRequest(BaseModel):
    role: str


class SetupBuilderRequest(BaseModel):
    budget: int = Field(gt=0)
    use_case: str


class CompareRequest(BaseModel):
    product_ids: List[int]


class ChatRequest(BaseModel):
    message: str
    history: Optional[List[Dict[str, Any]]] = Field(default_factory=list)
    stream: Optional[bool] = False
    product_id: Optional[int] = Field(default=None, gt=0)
    compare_product_ids: Optional[List[int]] = Field(default=None, min_length=2, max_length=3)


class GenerateProductAIRequest(BaseModel):
    name: str
    price: int = Field(ge=0)
    category: str
