namespace my.app;

entity Supplier {
    key ID: UUID ;
    name: String(100);
    description: String(500);
    address: String(200);
    email: String(100);
    tel: String(20);
    products: Composition of many Product on products.supplier = $self;
}


entity Product {
    key ID: UUID ;
    name: String(100);
    description: String(500);
    category: String(50);
    price: Decimal;
    stock: Integer;
    supplier: Association to Supplier;
}

