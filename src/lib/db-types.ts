// Auto-generated from your database schema — do not edit by hand.
// Regenerates automatically whenever a table is created or altered.

export type CollectionsRow = {
  id: string
  userId: string
  customerId: string | null
  customerName: string
  amount: number | string
  paymentMethod: string
  notes: string
  createdAt: string
}

export type CustomersRow = {
  id: string
  userId: string
  name: string
  phone: string
  area: string
  balance: number | string
  createdAt: string
}

export type OrderItemsRow = {
  id: string
  userId: string
  orderId: string
  productId: string
  productName: string
  quantity: number | string
  unitPrice: number | string
  lineTotal: number | string
}

export type OrdersRow = {
  id: string
  userId: string
  customerId: string | null
  customerName: string
  status: string
  total: number | string
  paymentStatus: string
  deliveryArea: string
  createdAt: string
}

export type ProductsRow = {
  id: string
  userId: string
  name: string
  sku: string
  category: string
  unit: string
  price: number | string
  stock: number | string
  minStock: number | string
  supplierId: string | null
  createdAt: string
}

export type SupplierDuesRow = {
  id: string
  userId: string
  supplierId: string | null
  supplierName: string
  orderId: string | null
  amount: number | string
  status: string
  notes: string
  createdAt: string
}

export type SuppliersRow = {
  id: string
  userId: string
  name: string
  phone: string
  category: string
  balance: number | string
  createdAt: string
}

export type UsersRow = {
  id: string
  email: string
  emailVerified: number | string | null
  displayName: string | null
  avatarUrl: string | null
  phone: string | null
  phoneVerified: number | string | null
  role: string | null
  metadata: string | null
  createdAt: string
  updatedAt: string
  lastSignIn: string
}
