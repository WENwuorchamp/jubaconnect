# JubaConnect – Relational Database Design (ERD)

The PostgreSQL + PostGIS database (`backend/prisma/schema.prisma`) contains **48 normalized tables** covering all 45 required entities plus multi-city geography, session tokens, and user favorites.

```mermaid
erDiagram
    City ||--o{ Neighbourhood : contains
    City ||--o{ Business : hosts
    City ||--o{ ServiceLocation : has
    City ||--o{ Event : hosts
    City ||--o{ CityReport : receives
    City ||--o{ GovernmentInstitution : governs
    City ||--o{ PublicAnnouncement : publishes
    City ||--o{ EmergencyContact : maintains

    User ||--o{ UserRole : holds
    User ||--|| UserProfile : has
    User ||--o{ RefreshToken : owns
    User ||--o{ Business : owns
    User ||--o| ServiceProvider : registers_as
    User ||--o| Driver : registers_as
    User ||--o{ Booking : creates
    User ||--o{ Order : places
    User ||--o{ FoodOrder : places
    User ||--o{ Payment : makes
    User ||--o{ TransportRequest : requests
    User ||--o{ Review : writes
    User ||--o{ CityReport : submits
    User ||--o{ Notification : receives
    User ||--o{ AuditLog : triggers

    ServiceCategory ||--o{ ServiceSubcategory : groups
    ServiceCategory ||--o{ Service : classifies
    Business ||--o{ Service : offers
    Business ||--o{ BusinessStaff : employs
    Business ||--o{ Product : sells
    Business ||--o{ Property : lists
    Business ||--o{ Restaurant : operates
    Business ||--o{ JobListing : posts
    ServiceProvider ||--o{ Service : offers

    Booking ||--o{ BookingItem : includes
    Booking ||--o{ Payment : settled_by
    Order ||--o{ OrderItem : includes
    Payment ||--o{ PaymentTransaction : records

    Property ||--o{ AccommodationListing : offers
    Restaurant ||--o{ Menu : serves
    FoodOrder ||--o{ FoodOrderItem : includes
    Driver ||--o{ Vehicle : drives
    Driver ||--o{ TransportRequest : fulfills
```

## Key Integrity & Indexing Guarantees
- **UUID Primary Keys** across all entities for safe distributed generation and unguessable resource identifiers.
- **Strict Foreign Keys** with explicit `onDelete` behavior (`Cascade` for owned child rows, `SetNull` for historical audit/reviews).
- **Decimal(12, 2)** for all monetary amounts paired with `CurrencyCode` (`SSP` or `USD`).
- **Demo Data Isolation**: `isDemo` boolean flags prevent demonstration listings from ever being misrepresented as verified real-world Juba businesses or unverified emergency numbers.
- **Composite Indexes** on `(cityId, isActive)`, `(categoryId, isActive)`, `(userId, status)`, `(latitude, longitude)`, and `(actorUserId, createdAt)` for fast search, filtering, and admin reporting.
