// Auto-generated from your database schema — do not edit by hand.
// Regenerates automatically whenever a table is created or altered.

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

export type SuppliersRow = {
  id: string
  userId: string
  name: string
  phone: string
  category: string
  balance: number | string
  createdAt: string
}
