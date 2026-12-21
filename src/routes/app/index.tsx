import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { blink } from '@/blink/client'
import type { CollectionsRow, CustomersRow, OrderItemsRow, OrdersRow, ProductsRow, SupplierDuesRow, SuppliersRow } from '@/lib/db-types'
import { BlinkClientBoundary } from '@/components/BlinkClientBoundary'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { toast } from 'sonner'
import { Activity, ArrowDownLeft, ArrowLeft, ArrowUpLeft, Boxes, Building2, ClipboardList, Factory, FileBarChart, LayoutDashboard, LogIn, LogOut, PackagePlus, Plus, Search, ShoppingBasket, Truck, Users, Wallet } from 'lucide-react'

export const Route = createFileRoute('/app/')({
  head: () => ({ meta: [{ title: 'الموفر | إدارة التوزيع' }, { name: 'description', content: 'إدارة توزيع الجملة والمخزون والطلبات في أمانة العاصمة صنعاء.' }] }),
  component: () => <BlinkClientBoundary fallback={<div className="p-8 text-muted-foreground">جارٍ تجهيز مساحة العمل…</div>}><DistributionApp /></BlinkClientBoundary>,
})

type Role = 'admin' | 'supplier' | 'grocery'
type Section = 'overview' | 'products' | 'orders' | 'customers' | 'suppliers' | 'inventory' | 'collections' | 'dues' | 'reports'

type MenuItem = { id: Section; label: string; icon: typeof LayoutDashboard }
const adminMenu: MenuItem[] = [
  { id: 'overview', label: 'الرئيسية', icon: LayoutDashboard },
  { id: 'orders', label: 'الطلبات والمبيعات', icon: ClipboardList },
  { id: 'collections', label: 'التحصيلات والمديونيات', icon: ArrowDownLeft },
  { id: 'dues', label: 'العمولات والمستحقات', icon: Wallet },
  { id: 'products', label: 'المنتجات والأصناف', icon: ShoppingBasket },
  { id: 'inventory', label: 'المخزون', icon: Boxes },
  { id: 'customers', label: 'البقالات والعملاء', icon: Users },
  { id: 'suppliers', label: 'الموردون والمصانع', icon: Factory },
  { id: 'reports', label: 'التقارير', icon: FileBarChart },
]
const supplierMenu: MenuItem[] = [
  { id: 'overview', label: 'ملخص المورد', icon: LayoutDashboard },
  { id: 'products', label: 'منتجاتي وأسعاري', icon: ShoppingBasket },
  { id: 'orders', label: 'الطلبات المتعلقة بي', icon: ClipboardList },
  { id: 'reports', label: 'تقارير التوريد', icon: FileBarChart },
]
const groceryMenu: MenuItem[] = [
  { id: 'overview', label: 'الرئيسية', icon: LayoutDashboard },
  { id: 'products', label: 'الكتالوج والأسعار', icon: ShoppingBasket },
  { id: 'orders', label: 'طلباتي', icon: ClipboardList },
  { id: 'customers', label: 'بيانات البقالة', icon: Building2 },
  { id: 'reports', label: 'ملخص الحساب', icon: FileBarChart },
]
const roleInfo: Record<Role, { label: string; title: string; detail: string; icon: typeof LayoutDashboard }> = {
  admin: { label: 'مدير النظام', title: 'مساحة الإدارة', detail: 'إدارة المنتجات والمخزون والعملاء والطلبات.', icon: LayoutDashboard },
  supplier: { label: 'المورد', title: 'مساحة المورد', detail: 'عرض المنتجات والطلبات والتقارير دون أزرار تعديل.', icon: Factory },
  grocery: { label: 'صاحب البقالة', title: 'مساحة البقالة', detail: 'استعراض الكتالوج ومتابعة الطلبات المحفوظة.', icon: Building2 },
}
const money = (value: number | string) => `${Number(value || 0).toLocaleString('ar-YE')} ر.ي`
const productsDb = blink.db.table<ProductsRow>('products')
const ordersDb = blink.db.table<OrdersRow>('orders')
const customersDb = blink.db.table<CustomersRow>('customers')
const suppliersDb = blink.db.table<SuppliersRow>('suppliers')
const itemsDb = blink.db.table<OrderItemsRow>('order_items')
const collectionsDb = blink.db.table<CollectionsRow>('collections')
const supplierDuesDb = blink.db.table<SupplierDuesRow>('supplier_dues')

function DistributionApp() {
  const [user, setUser] = useState<{ id: string; email?: string; displayName?: string } | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [role, setRole] = useState<Role | null>(() => {
    if (typeof window === 'undefined') return null
    const savedRole = window.localStorage.getItem('almuwafer_demo_role') as Role | null
    return savedRole && savedRole in roleInfo ? savedRole : null
  })
  const [section, setSection] = useState<Section>('overview')
  const [products, setProducts] = useState<ProductsRow[]>([])
  const [orders, setOrders] = useState<OrdersRow[]>([])
  const [customers, setCustomers] = useState<CustomersRow[]>([])
  const [suppliers, setSuppliers] = useState<SuppliersRow[]>([])
  const [collections, setCollections] = useState<CollectionsRow[]>([])
  const [supplierDues, setSupplierDues] = useState<SupplierDuesRow[]>([])
  const [query, setQuery] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => blink.auth.onAuthStateChanged(state => {
    setUser(state.user ? { id: state.user.id, email: state.user.email, displayName: state.user.displayName } : null)
    if (!state.isLoading) setAuthLoading(false)
  }), [])

  useEffect(() => {
    if (!user) return
    let active = true
    Promise.all([
      productsDb.list({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } }),
      ordersDb.list({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } }),
      customersDb.list({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } }),
      suppliersDb.list({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } }),
      collectionsDb.list({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } }),
      supplierDuesDb.list({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } }),
    ]).then(([p, o, c, s, col, dues]) => { if (active) { setProducts(p); setOrders(o); setCustomers(c); setSuppliers(s); setCollections(col); setSupplierDues(dues) } })
      .catch((error: Error) => toast.error('تعذر تحميل البيانات', { description: error.message }))
    return () => { active = false }
  }, [user])

  const menu = role === 'supplier' ? supplierMenu : role === 'grocery' ? groceryMenu : adminMenu
  const lowStock = products.filter(item => Number(item.stock) <= Number(item.minStock))
  const totalSales = orders.reduce((sum, item) => sum + Number(item.total), 0)
  const totalDue = customers.reduce((sum, item) => sum + Number(item.balance), 0)
  const collectedTotal = collections.reduce((sum, item) => sum + Number(item.amount), 0)
  const supplierDue = supplierDues.filter(item => item.status !== 'مدفوع').reduce((sum, item) => sum + Number(item.amount), 0) + suppliers.reduce((sum, item) => sum + Number(item.balance), 0)
  const filteredProducts = useMemo(() => products.filter(item => `${item.name} ${item.sku} ${item.category}`.toLowerCase().includes(query.toLowerCase())), [products, query])
  const title = menu.find(item => item.id === section)?.label ?? 'الرئيسية'
  const canManage = role === 'admin'

  function chooseRole(nextRole: Role) {
    setRole(nextRole)
    setSection('overview')
    setShowForm(false)
    window.localStorage.setItem('almuwafer_demo_role', nextRole)
  }

  async function reloadData() {
    if (!user) return
    const [p, o, c, s, col, dues] = await Promise.all([
      productsDb.list({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } }),
      ordersDb.list({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } }),
      customersDb.list({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } }),
      suppliersDb.list({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } }),
      collectionsDb.list({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } }),
      supplierDuesDb.list({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } }),
    ])
    setProducts(p); setOrders(o); setCustomers(c); setSuppliers(s); setCollections(col); setSupplierDues(dues)
  }

  async function addProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user || !canManage) return toast.error('هذه العملية متاحة لمدير النظام في وضع التجربة')
    const data = new FormData(event.currentTarget)
    setBusy(true)
    try {
      await productsDb.create({ userId: user.id, name: String(data.get('name')).trim(), sku: String(data.get('sku') || ''), category: String(data.get('category') || ''), unit: String(data.get('unit') || 'كرتون'), price: Number(data.get('price')), stock: Number(data.get('stock')), minStock: Number(data.get('minStock')), supplierId: null })
      await reloadData(); setShowForm(false); toast.success('تم حفظ الصنف في قاعدة البيانات')
    } catch (error) { toast.error('تعذر حفظ الصنف', { description: error instanceof Error ? error.message : 'حدث خطأ غير متوقع' }) }
    finally { setBusy(false) }
  }

  async function addCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user || !canManage) return toast.error('هذه العملية متاحة لمدير النظام في وضع التجربة')
    const data = new FormData(event.currentTarget)
    setBusy(true)
    try {
      await customersDb.create({ userId: user.id, name: String(data.get('name')).trim(), phone: String(data.get('phone') || ''), area: String(data.get('area') || ''), balance: 0 })
      await reloadData(); setShowForm(false); toast.success('تمت إضافة البقالة')
    } catch (error) { toast.error('تعذرت إضافة البقالة', { description: error instanceof Error ? error.message : 'حدث خطأ غير متوقع' }) }
    finally { setBusy(false) }
  }

  async function addSupplier(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user || !canManage) return toast.error('هذه العملية متاحة لمدير النظام في وضع التجربة')
    const data = new FormData(event.currentTarget)
    setBusy(true)
    try {
      await suppliersDb.create({ userId: user.id, name: String(data.get('name')).trim(), phone: String(data.get('phone') || ''), category: String(data.get('category') || ''), balance: 0 })
      await reloadData(); setShowForm(false); toast.success('تمت إضافة المورد')
    } catch (error) { toast.error('تعذرت إضافة المورد', { description: error instanceof Error ? error.message : 'حدث خطأ غير متوقع' }) }
    finally { setBusy(false) }
  }

  async function addOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user) return
    const data = new FormData(event.currentTarget)
    const product = products.find(item => item.id === String(data.get('productId')))
    const quantity = Number(data.get('quantity'))
    if (!product || quantity < 1 || quantity > Number(product.stock)) { toast.error('تحقق من الصنف والكمية المتاحة'); return }
    const name = String(data.get('customerName')).trim()
    const customer = customers.find(item => item.name === name)
    const total = quantity * Number(product.price)
    setBusy(true)
    try {
      const order = await ordersDb.create({ userId: user.id, customerId: customer?.id ?? null, customerName: name, status: 'جديد', total, paymentStatus: String(data.get('paymentStatus')), deliveryArea: String(data.get('area') || customer?.area || '') })
      await itemsDb.create({ userId: user.id, orderId: order.id, productId: product.id, productName: product.name, quantity, unitPrice: Number(product.price), lineTotal: total })
      await productsDb.update(product.id, { stock: Number(product.stock) - quantity })
      await reloadData(); setShowForm(false); toast.success('تم تسجيل الطلب وتحديث رصيد المخزون')
    } catch (error) { toast.error('تعذر تسجيل الطلب', { description: error instanceof Error ? error.message : 'حدث خطأ غير متوقع' }) }
    finally { setBusy(false) }
  }

  async function addCollection(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user || !canManage) return toast.error('هذه العملية متاحة لمدير النظام في وضع التجربة')
    const data = new FormData(event.currentTarget)
    const customerId = String(data.get('customerId') || '')
    const customer = customers.find(item => item.id === customerId)
    const amount = Number(data.get('amount'))
    if (!customer || amount <= 0) return toast.error('اختر بقالة وأدخل مبلغاً صحيحاً')
    setBusy(true)
    try {
      await collectionsDb.create({ userId: user.id, customerId: customer.id, customerName: customer.name, amount, paymentMethod: String(data.get('paymentMethod') || 'نقدي'), notes: String(data.get('notes') || '') })
      await customersDb.update(customer.id, { balance: Math.max(0, Number(customer.balance) - amount) })
      await reloadData(); setShowForm(false); toast.success('تم تسجيل التحصيل وتحديث مديونية البقالة')
    } catch (error) { toast.error('تعذر تسجيل التحصيل', { description: error instanceof Error ? error.message : 'حدث خطأ غير متوقع' }) }
    finally { setBusy(false) }
  }

  async function addSupplierDue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user || !canManage) return toast.error('هذه العملية متاحة لمدير النظام في وضع التجربة')
    const data = new FormData(event.currentTarget)
    const supplierId = String(data.get('supplierId') || '')
    const supplier = suppliers.find(item => item.id === supplierId)
    const amount = Number(data.get('amount'))
    if (!supplier || amount <= 0) return toast.error('اختر مورداً وأدخل مبلغاً صحيحاً')
    setBusy(true)
    try {
      const status = String(data.get('status') || 'مستحق')
      await supplierDuesDb.create({ userId: user.id, supplierId: supplier.id, supplierName: supplier.name, orderId: null, amount, status, notes: String(data.get('notes') || '') })
      if (status !== 'مدفوع') await suppliersDb.update(supplier.id, { balance: Number(supplier.balance) + amount })
      await reloadData(); setShowForm(false); toast.success('تم حفظ المستحق في قاعدة البيانات')
    } catch (error) { toast.error('تعذر حفظ المستحق', { description: error instanceof Error ? error.message : 'حدث خطأ غير متوقع' }) }
    finally { setBusy(false) }
  }

  if (authLoading) return <div className="grid min-h-dvh place-items-center" dir="rtl"><div className="size-8 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>
  if (!user) return <LoginCard />
  if (!role) return <RolePicker userName={user.displayName || user.email || 'حساب الموفر'} onChoose={chooseRole} onLogout={() => blink.auth.logout()} />

  return <div dir="rtl" className="min-h-dvh bg-background text-foreground">
    <DemoNotice role={role} />
    <div className="flex min-h-dvh pt-10">
      <aside className="fixed inset-y-10 right-0 z-30 hidden w-64 flex-col border-l border-sidebar-border bg-sidebar md:flex">
        <div className="flex h-[76px] items-center gap-3 border-b border-sidebar-border px-5"><div className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground"><ShoppingBasket className="size-5" /></div><div><div className="font-bold tracking-tight">الموفر</div><div className="text-xs text-muted-foreground">{roleInfo[role].title}</div></div></div>
        <div className="px-4 pb-2 pt-6 text-[11px] font-semibold text-muted-foreground">{roleInfo[role].label}</div>
        <nav className="flex-1 space-y-1 px-3">{menu.map(item => <button key={item.id} onClick={() => { setSection(item.id); setShowForm(false) }} className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-right text-sm transition-all ${section === item.id ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'}`}><item.icon className="size-[18px]" /><span>{item.label}</span>{item.id === 'orders' && orders.length > 0 && <span className="mr-auto rounded-full bg-background/20 px-2 py-0.5 text-xs">{orders.length}</span>}</button>)}</nav>
        <div className="border-t border-sidebar-border p-4"><div className="mb-3 flex items-center gap-2"><div className="grid size-9 place-items-center rounded-full bg-accent text-sm font-bold text-accent-foreground">{(user.displayName || user.email || 'م').slice(0, 1).toLocaleUpperCase()}</div><div className="min-w-0"><div className="truncate text-sm font-medium">{user.displayName || 'حساب الموفر'}</div><div className="truncate text-xs text-muted-foreground">{roleInfo[role].label}</div></div></div><button onClick={() => blink.auth.logout()} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-muted-foreground hover:bg-sidebar-accent"><LogOut className="size-4" /> تسجيل الخروج</button></div>
      </aside>
      <main className="min-w-0 flex-1 md:mr-64">
        <header className="sticky top-10 z-20 flex h-[72px] items-center justify-between border-b border-border/70 bg-background/90 px-4 backdrop-blur-md md:px-8"><div><div className="text-xs text-muted-foreground">الموفر <span className="mx-1">/</span> {roleInfo[role].label}</div><div className="mt-1 font-semibold">{title}</div></div><div className="flex items-center gap-2"><button onClick={() => setRole(null)} className="flex items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-2 text-[11px] font-medium text-muted-foreground hover:border-primary/40 hover:text-primary sm:gap-2 sm:px-3 sm:text-xs"><ArrowLeft className="size-3.5" /> <span className="sm:hidden">تبديل الدور</span><span className="hidden sm:inline">تبديل نوع الحساب</span></button><button onClick={() => blink.auth.logout()} className="grid size-10 place-items-center rounded-xl border border-border bg-card text-muted-foreground hover:text-foreground md:hidden" aria-label="تسجيل الخروج"><LogOut className="size-4" /></button></div></header>
        <nav aria-label="أقسام النظام" className="sticky top-[82px] z-10 flex gap-2 overflow-x-auto border-b border-border bg-background px-4 py-2 md:hidden">{menu.map(item => <button key={item.id} onClick={() => { setSection(item.id); setShowForm(false) }} className={`shrink-0 rounded-full px-3 py-2 text-xs font-medium ${section === item.id ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'}`}>{item.label}</button>)}</nav>
        <div className="mx-auto max-w-[1440px] p-4 sm:p-6 lg:p-8">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="mb-2 text-sm font-medium text-primary">{roleInfo[role].label}</p><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{section === 'overview' ? roleInfo[role].title : title}</h1><p className="mt-2 text-sm text-muted-foreground">{roleInfo[role].detail}</p></div>{canManage && section !== 'overview' && section !== 'reports' && <Button onClick={() => setShowForm(v => !v)} className="gap-2"><Plus className="size-4" />{section === 'products' || section === 'inventory' ? 'إضافة صنف' : section === 'customers' ? 'إضافة بقالة' : section === 'suppliers' ? 'إضافة مورد' : section === 'collections' ? 'تسجيل تحصيل' : section === 'dues' ? 'إضافة مستحق' : 'طلب جديد'}</Button>}{role === 'grocery' && section === 'orders' && <Button onClick={() => setShowForm(v => !v)} className="gap-2"><Plus className="size-4" />طلب جديد</Button>}</div>
          {section === 'overview' && <Overview role={role} totalSales={totalSales} orders={orders} products={products} customers={customers} suppliers={suppliers} lowStock={lowStock} totalDue={totalDue} supplierDue={supplierDue} onViewOrders={() => setSection('orders')} />}
          {section === 'products' && <ProductsView role={role} products={filteredProducts} query={query} setQuery={setQuery} showForm={showForm && canManage} busy={busy} onAdd={addProduct} onCancel={() => setShowForm(false)} />}
          {section === 'orders' && <OrdersView role={role} orders={orders} products={products} customers={customers} showForm={showForm && (canManage || role === 'grocery')} busy={busy} onAdd={addOrder} onCancel={() => setShowForm(false)} />}
          {section === 'customers' && <CustomersView role={role} customers={customers} showForm={showForm && canManage} busy={busy} onAdd={addCustomer} onCancel={() => setShowForm(false)} />}
          {section === 'suppliers' && <SuppliersView suppliers={suppliers} showForm={showForm && canManage} busy={busy} onAdd={addSupplier} onCancel={() => setShowForm(false)} />}
          {section === 'collections' && <CollectionsView collections={collections} customers={customers} showForm={showForm && canManage} busy={busy} onAdd={addCollection} onCancel={() => setShowForm(false)} />}
          {section === 'dues' && <SupplierDuesView dues={supplierDues} suppliers={suppliers} showForm={showForm && canManage} busy={busy} onAdd={addSupplierDue} onCancel={() => setShowForm(false)} />}
          {section === 'inventory' && <RecordsCard count={products.length} icon={Boxes} title="متابعة المخزون" detail="الأرصدة الفعلية للأصناف وحدود إعادة الطلب." headers={['الصنف', 'رمز الصنف', 'الرصيد', 'حد التنبيه', 'الحالة']} rows={products.map(p => [p.name, p.sku || '—', `${p.stock} ${p.unit}`, `${p.minStock} ${p.unit}`, Number(p.stock) <= Number(p.minStock) ? 'يحتاج إعادة طلب' : 'متوفر'])} />}
          {section === 'reports' && <ReportsView role={role} orders={orders} products={products} customers={customers} suppliers={suppliers} collections={collections} supplierDues={supplierDues} totalSales={totalSales} totalDue={totalDue} supplierDue={supplierDue} />}
        </div>
      </main>
    </div>
  </div>
}

function LoginCard() { return <main dir="rtl" className="grid min-h-dvh place-items-center p-5"><Card className="w-full max-w-md border-border/80 shadow-lg"><CardContent className="p-8 text-center"><div className="mx-auto mb-5 grid size-16 place-items-center rounded-2xl bg-primary text-primary-foreground"><ShoppingBasket className="size-8" /></div><p className="mb-2 text-sm font-semibold text-primary">الموفر · صنعاء</p><h1 className="text-3xl font-bold tracking-tight">إدارة توزيع الجملة، ببساطة</h1><p className="mt-3 leading-7 text-muted-foreground">سجّل الدخول ثم اختر نوع الحساب لتجربة لوحات الموفر المختلفة.</p><Button className="mt-7 h-11 w-full gap-2" onClick={() => blink.auth.login(window.location.href)}><LogIn className="size-4" /> تسجيل الدخول</Button><p className="mt-4 text-xs text-muted-foreground">تسجيل الدخول يتم عبر صفحة Blink المُدارة. لا يوجد تسجيل هاتف في النسخة التجريبية.</p></CardContent></Card></main> }

function RolePicker({ userName, onChoose, onLogout }: { userName: string; onChoose: (role: Role) => void; onLogout: () => void }) { return <main dir="rtl" className="min-h-dvh bg-background px-5 py-10"><div className="mx-auto max-w-5xl"><div className="mb-10 flex flex-wrap items-center justify-between gap-4"><div><div className="flex items-center gap-3"><span className="grid size-11 place-items-center rounded-2xl bg-primary text-primary-foreground"><ShoppingBasket className="size-5" /></span><div><p className="text-xl font-bold">الموفر</p><p className="text-sm text-muted-foreground">مرحباً {userName}</p></div></div></div><Button variant="outline" onClick={onLogout} className="gap-2"><LogOut className="size-4" /> تسجيل الخروج</Button></div><Card className="mb-6 border-amber-500/30 bg-amber-500/5"><CardContent className="flex gap-3 p-4 text-sm leading-6 text-amber-900 dark:text-amber-100"><span className="mt-1 size-2 shrink-0 rounded-full bg-amber-500" /><p><strong>وضع تجربة الواجهات:</strong> اختر الدور للتنقل بين لوحاته. الاختيار محفوظ على هذا الجهاز للتجربة فقط وليس صلاحية أمنية أو حساباً مستقلاً.</p></CardContent></Card><div className="mb-8"><p className="text-sm font-semibold text-primary">خطوة واحدة للبدء</p><h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">اختر مساحة العمل التي تريد تجربتها</h1><p className="mt-3 max-w-2xl leading-7 text-muted-foreground">سترى نفس بيانات حسابك الحالي بحسب الشاشة المختارة، مع منع عمليات التعديل في واجهة المورد على مستوى الواجهة فقط.</p></div><div className="grid gap-4 md:grid-cols-3">{(Object.keys(roleInfo) as Role[]).map(role => { const info = roleInfo[role]; const Icon = info.icon; return <button key={role} onClick={() => onChoose(role)} className="group rounded-3xl border border-border bg-card p-6 text-right shadow-sm transition-all hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg"><span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground"><Icon className="size-6" /></span><h2 className="mt-6 text-xl font-bold">{info.label}</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">{info.detail}</p><span className="mt-6 flex items-center gap-2 text-sm font-semibold text-primary">فتح اللوحة <ArrowLeft className="size-4" /></span></button> })}</div></div></main> }

function DemoNotice({ role }: { role: Role }) { return <div className="fixed inset-x-0 top-0 z-40 flex h-10 items-center justify-center gap-2 bg-amber-500 px-4 text-center text-xs font-semibold text-amber-950"><span className="size-1.5 rounded-full bg-amber-900" />وضع تجربة: الدور الحالي «{roleInfo[role].label}» — هذه الواجهة لا تمثل حماية خلفية مستقلة بعد</div> }

function Overview({ role, totalSales, orders, products, customers, suppliers, lowStock, totalDue, supplierDue, onViewOrders }: { role: Role; totalSales: number; orders: OrdersRow[]; products: ProductsRow[]; customers: CustomersRow[]; suppliers: SuppliersRow[]; lowStock: ProductsRow[]; totalDue: number; supplierDue: number; onViewOrders: () => void }) { const stats = role === 'supplier' ? [{ label: 'قيمة الطلبات', value: money(totalSales), note: `${orders.length} طلب محفوظ`, icon: Wallet }, { label: 'الأصناف المعروضة', value: products.length.toLocaleString('ar-YE'), note: 'للاطلاع فقط', icon: Boxes }, { label: 'الكميات الموردة', value: orders.length.toLocaleString('ar-YE'), note: 'حسب الطلبات المحفوظة', icon: Truck }, { label: 'المستحقات', value: money(supplierDue), note: 'تقرير للعرض فقط', icon: FileBarChart }] : role === 'grocery' ? [{ label: 'إجمالي طلباتي', value: money(totalSales), note: `${orders.length} طلب محفوظ`, icon: Wallet }, { label: 'الأصناف المتاحة', value: products.length.toLocaleString('ar-YE'), note: 'أسعار الكتالوج', icon: Boxes }, { label: 'طلبات قيد المتابعة', value: orders.filter(o => o.status !== 'مكتمل').length.toLocaleString('ar-YE'), note: 'تحتاج متابعة', icon: Truck }, { label: 'الرصيد المستحق', value: money(totalDue), note: 'من بيانات الحساب', icon: FileBarChart }] : [{ label: 'إجمالي المبيعات المسجلة', value: money(totalSales), note: `${orders.length} طلب محفوظ`, icon: Wallet }, { label: 'طلبات قيد المتابعة', value: orders.filter(o => o.status !== 'مكتمل').length.toLocaleString('ar-YE'), note: 'من الطلبات المحفوظة', icon: Truck }, { label: 'الأصناف المسجلة', value: products.length.toLocaleString('ar-YE'), note: `${lowStock.length} أصناف عند حد التنبيه`, icon: Boxes }, { label: 'البقالات والعملاء', value: customers.length.toLocaleString('ar-YE'), note: `${suppliers.length} مورد مسجل`, icon: Users }]; return <><div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stats.map(stat => <Card key={stat.label} className="border-border/70 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"><CardContent className="p-5"><div className="mb-5 flex items-center justify-between"><div className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary"><stat.icon className="size-5" /></div><Activity className="size-4 text-muted-foreground/50" /></div><p className="text-sm text-muted-foreground">{stat.label}</p><p className="mt-2 text-2xl font-bold tracking-tight">{stat.value}</p><p className="mt-1 text-xs text-muted-foreground">{stat.note}</p></CardContent></Card>)}</div><div className="grid gap-5 xl:grid-cols-[1.45fr_1fr]"><Card className="border-border/70 shadow-sm"><CardContent className="p-5 sm:p-6"><div className="mb-5 flex items-center justify-between"><div><h2 className="font-semibold">أحدث الطلبات</h2><p className="mt-1 text-xs text-muted-foreground">ملخص البيانات المحفوظة فعلياً</p></div><button onClick={onViewOrders} className="text-sm font-semibold text-primary hover:underline">عرض الكل</button></div>{orders.length ? <div className="space-y-1">{orders.slice(0, 5).map(order => <div key={order.id} className="flex items-center justify-between gap-3 border-t border-border/70 py-3"><div className="flex min-w-0 items-center gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-secondary-foreground"><ClipboardList className="size-4" /></span><div className="min-w-0"><p className="truncate text-sm font-medium">{order.customerName}</p><p className="text-xs text-muted-foreground">{order.deliveryArea || '—'} · {new Date(order.createdAt).toLocaleDateString('ar-YE')}</p></div></div><div className="text-left"><p className="text-sm font-semibold">{money(order.total)}</p><span className="text-xs text-primary">{order.status}</span></div></div>)}</div> : <EmptyPanel icon={ClipboardList} title="لا توجد طلبات حتى الآن" detail="ستظهر الطلبات المحفوظة هنا مباشرة." />}</CardContent></Card><Card className="border-border/70 shadow-sm"><CardContent className="p-5 sm:p-6"><div className="mb-5 flex items-center justify-between"><div><h2 className="font-semibold">{role === 'admin' ? 'تنبيهات المخزون' : 'حالة البيانات'}</h2><p className="mt-1 text-xs text-muted-foreground">{role === 'admin' ? 'الأصناف التي وصلت إلى حد إعادة الطلب' : 'ملخص سريع للمساحة الحالية'}</p></div><span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">{role === 'admin' ? `${lowStock.length} تنبيه` : 'للعرض'}</span></div>{role === 'admin' && lowStock.length ? <div className="space-y-3">{lowStock.slice(0, 5).map(product => <div key={product.id} className="flex items-center justify-between rounded-xl bg-secondary/70 p-3"><div className="flex items-center gap-3"><div className="grid size-9 place-items-center rounded-lg bg-card text-primary"><Boxes className="size-4" /></div><div><p className="text-sm font-medium">{product.name}</p><p className="text-xs text-muted-foreground">حد الطلب {product.minStock} {product.unit}</p></div></div><span className="text-sm font-bold text-primary">{product.stock} {product.unit}</span></div>)}</div> : <EmptyPanel icon={role === 'admin' ? Boxes : FileBarChart} title={role === 'admin' ? 'لا توجد تنبيهات' : 'لوحتك جاهزة للتجربة'} detail={role === 'admin' ? 'أضف أصنافك وحدد حد التنبيه لمتابعة المخزون.' : 'استخدم القائمة لاستعراض الكتالوج والطلبات والتقارير.'} />}</CardContent></Card></div></> }

function ProductsView({ role, products, query, setQuery, showForm, busy, onAdd, onCancel }: { role: Role; products: ProductsRow[]; query: string; setQuery: (value: string) => void; showForm: boolean; busy: boolean; onAdd: (event: FormEvent<HTMLFormElement>) => void; onCancel: () => void }) { return <>{role === 'supplier' && <ReadOnlyMessage text="هذه الصفحة للعرض فقط. لا توجد عمليات إضافة أو تعديل أو حذف للمورد." />}{showForm && <ProductForm busy={busy} onSubmit={onAdd} onCancel={onCancel} />}<div className="mb-4 flex max-w-sm items-center gap-2 rounded-xl border border-border bg-card px-3"><Search className="size-4 text-muted-foreground" /><Input className="border-0 shadow-none focus-visible:ring-0" value={query} onChange={e => setQuery(e.target.value)} placeholder="ابحث عن صنف أو رمز…" /></div><RecordsCard count={products.length} icon={ShoppingBasket} title={role === 'supplier' ? 'المنتجات والأسعار' : 'الأصناف والكتالوج'} detail={role === 'supplier' ? 'بيانات المنتجات المعروضة في مساحة العمل — للقراءة فقط.' : 'الأصناف والأسعار المحفوظة في قاعدة البيانات.'} headers={['الصنف', 'الرمز والتصنيف', 'سعر البيع', 'المخزون']} rows={products.map(p => [p.name, `${p.sku || '—'} · ${p.category || 'غير مصنف'}`, money(p.price), `${p.stock} ${p.unit}`])} /></> }

function OrdersView({ role, orders, products, customers, showForm, busy, onAdd, onCancel }: { role: Role; orders: OrdersRow[]; products: ProductsRow[]; customers: CustomersRow[]; showForm: boolean; busy: boolean; onAdd: (event: FormEvent<HTMLFormElement>) => void; onCancel: () => void }) { return <>{(role === 'supplier' || role === 'grocery') && <ReadOnlyMessage text={role === 'supplier' ? 'المورد يطّلع على الطلبات المتعلقة به وتقاريرها فقط.' : 'يمكن لصاحب البقالة تسجيل طلب جديد، ولا يمكنه تعديل الطلبات المحفوظة من هذه النسخة.'} />}{showForm && <OrderForm products={products} customers={customers} busy={busy} onSubmit={onAdd} onCancel={onCancel} />}<RecordsCard count={orders.length} icon={ClipboardList} title={role === 'supplier' ? 'الطلبات المتعلقة بي' : role === 'grocery' ? 'طلباتي' : 'الطلبات والمبيعات'} detail="البيانات المعروضة مأخوذة من الطلبات المحفوظة فعلياً." headers={['البقالة', 'المنطقة', 'تاريخ الطلب', 'الإجمالي', 'السداد']} rows={orders.map(o => [o.customerName, o.deliveryArea || '—', new Date(o.createdAt).toLocaleDateString('ar-YE'), money(o.total), o.paymentStatus])} /></> }

function CustomersView({ role, customers, showForm, busy, onAdd, onCancel }: { role: Role; customers: CustomersRow[]; showForm: boolean; busy: boolean; onAdd: (event: FormEvent<HTMLFormElement>) => void; onCancel: () => void }) { return <>{role !== 'admin' && <ReadOnlyMessage text="بيانات البقالة مرتبطة بمساحة العمل الحالية، وهذه الشاشة للعرض فقط." />}{showForm && <CustomerForm busy={busy} onSubmit={onAdd} onCancel={onCancel} />}<RecordsCard count={customers.length} icon={Users} title={role === 'grocery' ? 'بيانات البقالة' : 'البقالات والعملاء'} detail="سجلات العملاء المحفوظة في قاعدة البيانات." headers={['اسم البقالة', 'الهاتف', 'المنطقة', 'الرصيد']} rows={customers.map(c => [c.name, c.phone || '—', c.area || '—', money(c.balance)])} /></> }

function SuppliersView({ suppliers, showForm, busy, onAdd, onCancel }: { suppliers: SuppliersRow[]; showForm: boolean; busy: boolean; onAdd: (event: FormEvent<HTMLFormElement>) => void; onCancel: () => void }) { return <>{showForm && <SupplierForm busy={busy} onSubmit={onAdd} onCancel={onCancel} />}<RecordsCard count={suppliers.length} icon={Factory} title="الموردون والمصانع" detail="بيانات الموردين والمستحقات المحفوظة في الحساب." headers={['المورد', 'الهاتف', 'التخصص', 'المستحقات']} rows={suppliers.map(s => [s.name, s.phone || '—', s.category || '—', money(s.balance)])} /></> }

function CollectionsView({ collections, customers, showForm, busy, onAdd, onCancel }: { collections: CollectionsRow[]; customers: CustomersRow[]; showForm: boolean; busy: boolean; onAdd: (event: FormEvent<HTMLFormElement>) => void; onCancel: () => void }) { return <>{showForm && <CollectionForm customers={customers} busy={busy} onSubmit={onAdd} onCancel={onCancel} />}<RecordsCard count={collections.length} icon={ArrowDownLeft} title="سجل التحصيلات" detail="كل عملية تحصيل محفوظة فعلياً مع طريقة السداد والملاحظات." headers={['البقالة', 'المبلغ', 'طريقة السداد', 'التاريخ', 'ملاحظات']} rows={collections.map(item => [item.customerName, money(item.amount), item.paymentMethod, new Date(item.createdAt).toLocaleDateString('ar-YE'), item.notes || '—'])} /></> }

function SupplierDuesView({ dues, suppliers, showForm, busy, onAdd, onCancel }: { dues: SupplierDuesRow[]; suppliers: SuppliersRow[]; showForm: boolean; busy: boolean; onAdd: (event: FormEvent<HTMLFormElement>) => void; onCancel: () => void }) { return <>{showForm && <SupplierDueForm suppliers={suppliers} busy={busy} onSubmit={onAdd} onCancel={onCancel} />}<RecordsCard count={dues.length} icon={Wallet} title="العمولات ومستحقات الموردين" detail="سجل مالي تشغيلي للعرض والمتابعة، دون دفع إلكتروني." headers={['المورد', 'المبلغ', 'الحالة', 'التاريخ', 'ملاحظات']} rows={dues.map(item => [item.supplierName, money(item.amount), item.status, new Date(item.createdAt).toLocaleDateString('ar-YE'), item.notes || '—'])} /></> }

function ReportsView({ role, orders, products, customers, suppliers, collections, supplierDues, totalSales, totalDue, supplierDue }: { role: Role; orders: OrdersRow[]; products: ProductsRow[]; customers: CustomersRow[]; suppliers: SuppliersRow[]; collections: CollectionsRow[]; supplierDues: SupplierDuesRow[]; totalSales: number; totalDue: number; supplierDue: number }) { const collectedTotal = collections.reduce((sum, item) => sum + Number(item.amount), 0); const paidDues = supplierDues.filter(item => item.status === 'مدفوع').reduce((sum, item) => sum + Number(item.amount), 0); return <div className="space-y-5"><ReadOnlyMessage text={role === 'admin' ? 'ملخص تشغيلي مبني على البيانات المحفوظة — لا توجد عمليات مالية مدفوعة أو اشتراكات.' : 'التقارير للعرض فقط في النسخة التجريبية، ولا تسمح بتعديل أي بيانات مالية.'} /><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{[{ label: 'المبيعات', value: money(totalSales), icon: Wallet }, { label: 'التحصيلات', value: money(collectedTotal), icon: ArrowDownLeft }, { label: 'عدد الطلبات', value: orders.length.toLocaleString('ar-YE'), icon: ClipboardList }, { label: 'مديونية العملاء', value: money(totalDue), icon: Users }, { label: role === 'supplier' ? 'المستحقات' : 'المستحقات القائمة', value: role === 'supplier' ? money(supplierDue) : money(Math.max(0, supplierDue - paidDues)), icon: Factory }].map(item => <Card key={item.label}><CardContent className="p-5"><item.icon className="size-5 text-primary" /><p className="mt-4 text-sm text-muted-foreground">{item.label}</p><p className="mt-1 text-xl font-bold">{item.value}</p></CardContent></Card>)}</div><RecordsCard count={products.length} icon={FileBarChart} title="مؤشرات الأصناف" detail="نظرة تشغيلية على الأصناف الحالية." headers={['إجمالي الأصناف', 'أصناف منخفضة', 'العملاء', 'التحصيلات', 'حالة البيانات']} rows={[[products.length.toLocaleString('ar-YE'), products.filter(p => Number(p.stock) <= Number(p.minStock)).length.toLocaleString('ar-YE'), customers.length.toLocaleString('ar-YE'), money(collectedTotal), 'بيانات حقيقية محفوظة']]} /></div> }

function CollectionForm({ customers, busy, onSubmit, onCancel }: { customers: CustomersRow[]; busy: boolean; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onCancel: () => void }) { return <Card className="mb-5 border-primary/20"><CardContent className="p-5"><h2 className="mb-4 font-semibold">تسجيل تحصيل من بقالة</h2>{customers.length ? <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Field label="البقالة"><select name="customerId" required className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="">اختر البقالة</option>{customers.map(customer => <option key={customer.id} value={customer.id}>{customer.name} — مديونية {money(customer.balance)}</option>)}</select></Field><Field label="المبلغ"><Input name="amount" type="number" min="0.01" step="0.01" required placeholder="0" /></Field><Field label="طريقة السداد"><select name="paymentMethod" defaultValue="نقدي" className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="نقدي">نقدي</option><option value="تحويل">تحويل</option><option value="شيك">شيك</option></select></Field><Field label="ملاحظات"><Input name="notes" placeholder="اختياري" /></Field><FormActions busy={busy} onCancel={onCancel} label="حفظ التحصيل" /></form> : <EmptyPanel icon={Users} title="أضف بقالات أولاً" detail="يجب تسجيل عميل قبل تسجيل عملية تحصيل." />}</CardContent></Card> }
function SupplierDueForm({ suppliers, busy, onSubmit, onCancel }: { suppliers: SuppliersRow[]; busy: boolean; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onCancel: () => void }) { return <Card className="mb-5 border-primary/20"><CardContent className="p-5"><h2 className="mb-4 font-semibold">إضافة مستحق أو عمولة مورد</h2>{suppliers.length ? <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Field label="المورد"><select name="supplierId" required className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="">اختر المورد</option>{suppliers.map(supplier => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</select></Field><Field label="المبلغ"><Input name="amount" type="number" min="0.01" step="0.01" required placeholder="0" /></Field><Field label="الحالة"><select name="status" defaultValue="مستحق" className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="مستحق">مستحق</option><option value="مسدد">مسدد</option><option value="مدفوع">مدفوع</option></select></Field><Field label="ملاحظات"><Input name="notes" placeholder="اختياري" /></Field><FormActions busy={busy} onCancel={onCancel} label="حفظ المستحق" /></form> : <EmptyPanel icon={Factory} title="أضف موردين أولاً" detail="يجب تسجيل مورد قبل إضافة مستحق أو عمولة." />}</CardContent></Card> }

function ProductForm({ busy, onSubmit, onCancel }: { busy: boolean; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onCancel: () => void }) { return <Card className="mb-5 border-primary/20"><CardContent className="p-5"><h2 className="mb-4 font-semibold">صنف جديد</h2><form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Field label="اسم الصنف"><Input name="name" required placeholder="مثال: أرز بسمتي" /></Field><Field label="رمز الصنف"><Input name="sku" placeholder="اختياري" /></Field><Field label="التصنيف"><Input name="category" placeholder="مواد غذائية" /></Field><Field label="وحدة البيع"><Input name="unit" defaultValue="كرتون" required /></Field><Field label="سعر البيع"><Input name="price" type="number" min="0" step="0.01" required placeholder="0" /></Field><Field label="الرصيد الحالي"><Input name="stock" type="number" min="0" step="1" required placeholder="0" /></Field><Field label="حد التنبيه"><Input name="minStock" type="number" min="0" step="1" defaultValue="5" required /></Field><FormActions busy={busy} onCancel={onCancel} label="حفظ الصنف" /></form></CardContent></Card> }
function CustomerForm({ busy, onSubmit, onCancel }: { busy: boolean; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onCancel: () => void }) { return <Card className="mb-5 border-primary/20"><CardContent className="p-5"><h2 className="mb-4 font-semibold">إضافة بقالة / عميل</h2><form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Field label="اسم البقالة"><Input name="name" required placeholder="اسم المتجر" /></Field><Field label="رقم الهاتف"><Input name="phone" type="tel" placeholder="اختياري" /></Field><Field label="المنطقة"><Input name="area" placeholder="المديرية / الحي" /></Field><FormActions busy={busy} onCancel={onCancel} label="حفظ العميل" /></form></CardContent></Card> }
function SupplierForm({ busy, onSubmit, onCancel }: { busy: boolean; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onCancel: () => void }) { return <Card className="mb-5 border-primary/20"><CardContent className="p-5"><h2 className="mb-4 font-semibold">إضافة مورد / مصنع</h2><form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Field label="اسم المورد"><Input name="name" required placeholder="اسم المورد أو المصنع" /></Field><Field label="رقم الهاتف"><Input name="phone" type="tel" placeholder="اختياري" /></Field><Field label="نوع التوريد"><Input name="category" placeholder="مواد غذائية" /></Field><FormActions busy={busy} onCancel={onCancel} label="حفظ المورد" /></form></CardContent></Card> }
function OrderForm({ products, customers, busy, onSubmit, onCancel }: { products: ProductsRow[]; customers: CustomersRow[]; busy: boolean; onSubmit: (event: FormEvent<HTMLFormElement>) => void; onCancel: () => void }) { return <Card className="mb-5 border-primary/20"><CardContent className="p-5"><h2 className="mb-4 font-semibold">تسجيل طلب بيع</h2>{products.length ? <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"><Field label="اسم البقالة"><Input name="customerName" list="customer-options" required placeholder="اسم العميل" /><datalist id="customer-options">{customers.map(c => <option key={c.id} value={c.name} />)}</datalist></Field><Field label="الصنف"><select name="productId" required className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="">اختر الصنف</option>{products.map(p => <option key={p.id} value={p.id}>{p.name} — {money(p.price)} (متاح {p.stock})</option>)}</select></Field><Field label="الكمية"><Input name="quantity" type="number" min="1" step="1" required defaultValue="1" /></Field><Field label="المنطقة"><Input name="area" placeholder="المديرية / الحي" /></Field><Field label="طريقة السداد"><select name="paymentStatus" className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="آجل">آجل</option><option value="نقدي">نقدي</option></select></Field><div className="flex gap-2 sm:col-span-2 lg:col-span-5"><Button disabled={busy} type="submit">حفظ الطلب وتحديث المخزون</Button><Button type="button" variant="outline" onClick={onCancel}>إلغاء</Button></div></form> : <EmptyPanel icon={Boxes} title="أضف أصنافاً أولاً" detail="يجب تسجيل منتج وسعره ورصيده قبل إنشاء طلب بيع." />}</CardContent></Card> }
function FormActions({ busy, onCancel, label }: { busy: boolean; onCancel: () => void; label: string }) { return <div className="flex items-end gap-2"><Button disabled={busy} type="submit">{label}</Button><Button type="button" variant="outline" onClick={onCancel}>إلغاء</Button></div> }
function ReadOnlyMessage({ text }: { text: string }) { return <div className="mb-5 flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4 text-sm leading-6 text-primary"><span className="mt-2 size-2 shrink-0 rounded-full bg-primary" /><p>{text}</p></div> }
function Field({ label, children }: { label: string; children: ReactNode }) { return <label className="grid gap-1.5 text-sm"><span className="font-medium">{label}</span>{children}</label> }
function EmptyPanel({ icon: Icon, title, detail }: { icon: typeof Boxes; title: string; detail: string }) { return <div className="grid min-h-40 place-items-center py-7 text-center"><div><span className="mx-auto mb-3 grid size-11 place-items-center rounded-xl bg-secondary text-secondary-foreground"><Icon className="size-5" /></span><p className="text-sm font-semibold">{title}</p><p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-muted-foreground">{detail}</p></div></div> }
function RecordsCard({ count, icon, title, detail, headers, rows }: { count: number; icon: typeof Boxes; title: string; detail: string; headers: string[]; rows: string[][] }) { return <Card className="border-border/70 shadow-sm"><CardContent className="p-5 sm:p-6"><div className="mb-5"><h2 className="font-semibold">{title}</h2><p className="mt-1 text-xs text-muted-foreground">{detail}</p></div>{count ? <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-right text-sm"><thead><tr>{headers.map(h => <th key={h} className="border-b border-border bg-secondary/50 px-3 py-3 font-medium text-muted-foreground">{h}</th>)}</tr></thead><tbody>{rows.map((row, i) => <tr key={`${row[0]}-${i}`} className="transition-colors hover:bg-secondary/30">{row.map((cell, j) => <td key={`${j}-${cell}`} className="border-b border-border/70 px-3 py-3.5">{cell}</td>)}</tr>)}</tbody></table></div> : <EmptyPanel icon={icon} title="لا توجد سجلات بعد" detail="هذه القائمة تعرض البيانات التي تدخلها أنت فقط، ولا تحتوي على بيانات تجريبية." />}</CardContent></Card> }
