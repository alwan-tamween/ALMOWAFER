import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { blink } from '@/blink/client'
import type { CustomersRow, OrdersRow, ProductsRow, SuppliersRow } from '@/lib/db-types'
import { BlinkClientBoundary } from '@/components/BlinkClientBoundary'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { toast } from 'sonner'
import { Activity, ArrowDownLeft, ArrowUpLeft, Boxes, Building2, ClipboardList, Factory, LayoutDashboard, LogIn, LogOut, PackagePlus, Plus, Search, ShoppingBasket, Truck, Users, Wallet } from 'lucide-react'

export const Route = createFileRoute('/app/')({
  head: () => ({ meta: [{ title: 'الموفر | إدارة التوزيع' }, { name: 'description', content: 'إدارة توزيع الجملة والمخزون والطلبات في أمانة العاصمة صنعاء.' }] }),
  component: () => <BlinkClientBoundary fallback={<div className="p-8 text-muted-foreground">جارٍ تجهيز مساحة العمل…</div>}><DistributionApp /></BlinkClientBoundary>,
})

type Section = 'overview' | 'products' | 'orders' | 'customers' | 'suppliers' | 'inventory'
const menu: { id: Section; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'الرئيسية', icon: LayoutDashboard },
  { id: 'orders', label: 'الطلبات والمبيعات', icon: ClipboardList },
  { id: 'products', label: 'المنتجات والأصناف', icon: ShoppingBasket },
  { id: 'inventory', label: 'المخزون', icon: Boxes },
  { id: 'customers', label: 'البقالات والعملاء', icon: Users },
  { id: 'suppliers', label: 'الموردون والمصانع', icon: Factory },
]
const money = (value: number | string) => `${Number(value || 0).toLocaleString('ar-YE')} ر.ي`
const productsDb = blink.db.table<ProductsRow>('products')
const ordersDb = blink.db.table<OrdersRow>('orders')
const customersDb = blink.db.table<CustomersRow>('customers')
const suppliersDb = blink.db.table<SuppliersRow>('suppliers')
const itemsDb = blink.db.table('order_items')

function DistributionApp() {
  const [user, setUser] = useState<{ id: string; email?: string; displayName?: string } | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [section, setSection] = useState<Section>('overview')
  const [products, setProducts] = useState<ProductsRow[]>([])
  const [orders, setOrders] = useState<OrdersRow[]>([])
  const [customers, setCustomers] = useState<CustomersRow[]>([])
  const [suppliers, setSuppliers] = useState<SuppliersRow[]>([])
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
    ]).then(([p, o, c, s]) => { if (active) { setProducts(p); setOrders(o); setCustomers(c); setSuppliers(s) } })
      .catch((error: Error) => toast.error('تعذر تحميل البيانات', { description: error.message }))
    return () => { active = false }
  }, [user])

  const lowStock = products.filter(item => Number(item.stock) <= Number(item.minStock))
  const totalSales = orders.reduce((sum, item) => sum + Number(item.total), 0)
  const filteredProducts = useMemo(() => products.filter(item => `${item.name} ${item.sku} ${item.category}`.toLowerCase().includes(query.toLowerCase())), [products, query])
  const title = menu.find(item => item.id === section)?.label ?? 'الرئيسية'

  async function addProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user) return
    const data = new FormData(event.currentTarget)
    setBusy(true)
    try {
      await productsDb.create({ userId: user.id, name: String(data.get('name')).trim(), sku: String(data.get('sku') || ''), category: String(data.get('category') || ''), unit: String(data.get('unit') || 'كرتون'), price: Number(data.get('price')), stock: Number(data.get('stock')), minStock: Number(data.get('minStock')) })
      setProducts(await productsDb.list({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } }))
      setShowForm(false)
      toast.success('تم حفظ الصنف في قاعدة البيانات')
    } catch (error) { toast.error('تعذر حفظ الصنف', { description: error instanceof Error ? error.message : 'حدث خطأ غير متوقع' }) }
    finally { setBusy(false) }
  }

  async function addCustomer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user) return
    const data = new FormData(event.currentTarget)
    setBusy(true)
    try {
      await customersDb.create({ userId: user.id, name: String(data.get('name')).trim(), phone: String(data.get('phone') || ''), area: String(data.get('area') || ''), balance: 0 })
      setCustomers(await customersDb.list({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } }))
      setShowForm(false); toast.success('تمت إضافة العميل')
    } catch (error) { toast.error('تعذرت إضافة العميل', { description: error instanceof Error ? error.message : 'حدث خطأ غير متوقع' }) }
    finally { setBusy(false) }
  }

  async function addSupplier(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user) return
    const data = new FormData(event.currentTarget)
    setBusy(true)
    try {
      await suppliersDb.create({ userId: user.id, name: String(data.get('name')).trim(), phone: String(data.get('phone') || ''), category: String(data.get('category') || ''), balance: 0 })
      setSuppliers(await suppliersDb.list({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } }))
      setShowForm(false); toast.success('تمت إضافة المورد')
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
      const [nextOrders, nextProducts] = await Promise.all([ordersDb.list({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } }), productsDb.list({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } })])
      setOrders(nextOrders); setProducts(nextProducts); setShowForm(false); toast.success('تم تسجيل الطلب وتحديث رصيد المخزون')
    } catch (error) { toast.error('تعذر تسجيل الطلب', { description: error instanceof Error ? error.message : 'حدث خطأ غير متوقع' }) }
    finally { setBusy(false) }
  }

  if (authLoading) return <div className="grid min-h-dvh place-items-center" dir="rtl"><div className="size-8 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>

  return <div dir="rtl" className="min-h-dvh bg-background text-foreground">
    {!user ? <main className="grid min-h-dvh place-items-center p-5"><Card className="w-full max-w-md border-border/80 shadow-lg"><CardContent className="p-8 text-center">
      <div className="mx-auto mb-5 grid size-16 place-items-center rounded-2xl bg-primary text-primary-foreground"><ShoppingBasket className="size-8" /></div>
      <p className="mb-2 text-sm font-semibold text-primary">الموفر · صنعاء</p><h1 className="text-3xl font-bold tracking-tight">إدارة توزيع الجملة، ببساطة</h1><p className="mt-3 leading-7 text-muted-foreground">سجّل الدخول لبدء إدارة أصنافك وطلباتك وعملائك. بيانات كل حساب محفوظة بشكل خاص.</p>
      <Button className="mt-7 h-11 w-full gap-2" onClick={() => blink.auth.login(window.location.href)}><LogIn className="size-4" /> تسجيل الدخول</Button>
      <p className="mt-4 text-xs text-muted-foreground">تسجيل الدخول وإدارة الحساب تتم عبر صفحة Blink الآمنة.</p>
    </CardContent></Card></main> : <div className="flex min-h-dvh">
      <aside className="fixed inset-y-0 right-0 z-30 hidden w-64 flex-col border-l border-sidebar-border bg-sidebar md:flex">
        <div className="flex h-[76px] items-center gap-3 border-b border-sidebar-border px-5"><div className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground"><ShoppingBasket className="size-5" /></div><div><div className="font-bold tracking-tight">الموفر</div><div className="text-xs text-muted-foreground">منظومة التوزيع الذكي</div></div></div>
        <div className="px-4 pb-2 pt-6 text-[11px] font-semibold text-muted-foreground">مساحة العمل</div>
        <nav className="flex-1 space-y-1 px-3">{menu.map(item => <button key={item.id} onClick={() => { setSection(item.id); setShowForm(false) }} className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-right text-sm transition-all ${section === item.id ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'}`}><item.icon className="size-[18px]" /><span>{item.label}</span>{item.id === 'orders' && orders.length > 0 && <span className="mr-auto rounded-full bg-background/20 px-2 py-0.5 text-xs">{orders.length}</span>}</button>)}</nav>
        <div className="border-t border-sidebar-border p-4"><div className="mb-3 flex items-center gap-2"><div className="grid size-9 place-items-center rounded-full bg-accent text-sm font-bold text-accent-foreground">{(user.displayName || user.email || 'م').slice(0, 1).toLocaleUpperCase()}</div><div className="min-w-0"><div className="truncate text-sm font-medium">{user.displayName || 'حساب الموفر'}</div><div className="truncate text-xs text-muted-foreground">{user.email}</div></div></div><button onClick={() => blink.auth.logout()} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-muted-foreground hover:bg-sidebar-accent"><LogOut className="size-4" /> تسجيل الخروج</button></div>
      </aside>
      <main className="min-w-0 flex-1 md:mr-64">
        <header className="sticky top-0 z-20 flex h-[72px] items-center justify-between border-b border-border/70 bg-background/90 px-4 backdrop-blur-md md:px-8"><div><div className="text-xs text-muted-foreground">الموفر <span className="mx-1">/</span> مساحة العمل</div><div className="mt-1 font-semibold">{title}</div></div><div className="flex items-center gap-2"><div className="hidden items-center gap-2 rounded-full border border-border bg-card px-3 py-2 text-xs text-muted-foreground sm:flex"><span className="size-2 rounded-full bg-primary" /> نظام التوزيع نشط</div><button onClick={() => blink.auth.logout()} className="grid size-10 place-items-center rounded-xl border border-border bg-card text-muted-foreground hover:text-foreground md:hidden" aria-label="تسجيل الخروج"><LogOut className="size-4" /></button></div></header>
        <nav aria-label="أقسام النظام" className="sticky top-[72px] z-10 flex gap-2 overflow-x-auto border-b border-border bg-background px-4 py-2 md:hidden">{menu.map(item => <button key={item.id} onClick={() => { setSection(item.id); setShowForm(false) }} className={`shrink-0 rounded-full px-3 py-2 text-xs font-medium ${section === item.id ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'}`}>{item.label}</button>)}</nav>
        <div className="mx-auto max-w-[1440px] p-4 sm:p-6 lg:p-8">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="mb-2 text-sm font-medium text-primary">أهلاً بك في الموفر</p><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{section === 'overview' ? 'نظرة عامة على التوزيع' : title}</h1><p className="mt-2 text-sm text-muted-foreground">إدارة عملياتك اليومية في أمانة العاصمة صنعاء.</p></div>{section !== 'overview' && <Button onClick={() => setShowForm(v => !v)} className="gap-2"><Plus className="size-4" />{section === 'products' || section === 'inventory' ? 'إضافة صنف' : section === 'customers' ? 'إضافة بقالة' : section === 'suppliers' ? 'إضافة مورد' : 'طلب جديد'}</Button>}</div>
          {section === 'overview' && <>
            <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[
              { label: 'إجمالي المبيعات المسجلة', value: money(totalSales), note: `${orders.length} طلب محفوظ`, icon: Wallet, tint: 'bg-primary/10 text-primary' },
              { label: 'طلبات قيد المتابعة', value: orders.filter(order => order.status !== 'مكتمل').length.toLocaleString('ar-YE'), note: 'من الطلبات المحفوظة', icon: Truck, tint: 'bg-amber-500/10 text-amber-700 dark:text-amber-300' },
              { label: 'الأصناف المسجلة', value: products.length.toLocaleString('ar-YE'), note: `${lowStock.length} أصناف عند حد التنبيه`, icon: Boxes, tint: 'bg-sky-500/10 text-sky-700 dark:text-sky-300' },
              { label: 'البقالات والعملاء', value: customers.length.toLocaleString('ar-YE'), note: `${suppliers.length} مورد مسجل`, icon: Users, tint: 'bg-rose-500/10 text-rose-700 dark:text-rose-300' },
            ].map(stat => <Card key={stat.label} className="border-border/70 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"><CardContent className="p-5"><div className="mb-5 flex items-center justify-between"><div className={`grid size-11 place-items-center rounded-xl ${stat.tint}`}><stat.icon className="size-5" /></div><Activity className="size-4 text-muted-foreground/50" /></div><p className="text-sm text-muted-foreground">{stat.label}</p><p className="mt-2 text-2xl font-bold tracking-tight">{stat.value}</p><p className="mt-1 text-xs text-muted-foreground">{stat.note}</p></CardContent></Card>)}</div>
            <div className="grid gap-5 xl:grid-cols-[1.45fr_1fr]"><Card className="border-border/70 shadow-sm"><CardContent className="p-5 sm:p-6"><div className="mb-5 flex items-center justify-between"><div><h2 className="font-semibold">أحدث الطلبات</h2><p className="mt-1 text-xs text-muted-foreground">ملخص الطلبات المحفوظة فعلياً</p></div><button onClick={() => setSection('orders')} className="text-sm font-semibold text-primary hover:underline">عرض الكل</button></div>{orders.length ? <div className="space-y-1">{orders.slice(0, 5).map(order => <div key={order.id} className="flex items-center justify-between gap-3 border-t border-border/70 py-3"><div className="flex min-w-0 items-center gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-secondary-foreground"><ClipboardList className="size-4" /></span><div className="min-w-0"><p className="truncate text-sm font-medium">{order.customerName}</p><p className="text-xs text-muted-foreground">{order.deliveryArea || '—'} · {new Date(order.createdAt).toLocaleDateString('ar-YE')}</p></div></div><div className="text-left"><p className="text-sm font-semibold">{money(order.total)}</p><span className="text-xs text-primary">{order.status}</span></div></div>)}</div> : <EmptyPanel icon={ClipboardList} title="لا توجد طلبات حتى الآن" detail="عند تسجيل طلب جديد سيظهر هنا مباشرة." />}</CardContent></Card>
              <Card className="border-border/70 shadow-sm"><CardContent className="p-5 sm:p-6"><div className="mb-5 flex items-center justify-between"><div><h2 className="font-semibold">تنبيهات المخزون</h2><p className="mt-1 text-xs text-muted-foreground">الأصناف التي وصلت إلى حد إعادة الطلب</p></div><span className="rounded-full bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:text-amber-200">{lowStock.length} تنبيه</span></div>{lowStock.length ? <div className="space-y-3">{lowStock.slice(0, 5).map(product => <div key={product.id} className="flex items-center justify-between rounded-xl bg-secondary/70 p-3"><div className="flex items-center gap-3"><div className="grid size-9 place-items-center rounded-lg bg-card text-primary"><Boxes className="size-4" /></div><div><p className="text-sm font-medium">{product.name}</p><p className="text-xs text-muted-foreground">حد الطلب {product.minStock} {product.unit}</p></div></div><span className="text-sm font-bold text-amber-700 dark:text-amber-300">{product.stock} {product.unit}</span></div>)}</div> : <EmptyPanel icon={Boxes} title="لا توجد تنبيهات" detail="أضف أصنافك وحدد حد التنبيه لمتابعة المخزون." />}</CardContent></Card></div>
            <div className="mt-5 grid gap-4 sm:grid-cols-3">{[{ icon: ArrowDownLeft, label: 'ابدأ بإضافة الأصناف', section: 'products' as Section }, { icon: Building2, label: 'سجّل بقالاتك وعملاءك', section: 'customers' as Section }, { icon: PackagePlus, label: 'سجّل أول طلب بيع', section: 'orders' as Section }].map(item => <button key={item.label} onClick={() => { setSection(item.section); setShowForm(true) }} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 text-right transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-sm"><span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary"><item.icon className="size-5" /></span><span className="text-sm font-medium">{item.label}</span><ArrowUpLeft className="mr-auto size-4 text-muted-foreground" /></button>)}</div>
          </>}
          {section === 'products' && <>{showForm && <Card className="mb-5 border-primary/20"><CardContent className="p-5"><h2 className="mb-4 font-semibold">صنف جديد</h2><form onSubmit={addProduct} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Field label="اسم الصنف"><Input name="name" required placeholder="مثال: أرز بسمتي" /></Field><Field label="رمز الصنف"><Input name="sku" placeholder="اختياري" /></Field><Field label="التصنيف"><Input name="category" placeholder="مواد غذائية" /></Field><Field label="وحدة البيع"><Input name="unit" defaultValue="كرتون" required /></Field><Field label="سعر البيع"><Input name="price" type="number" min="0" step="0.01" required placeholder="0" /></Field><Field label="الرصيد الحالي"><Input name="stock" type="number" min="0" step="1" required placeholder="0" /></Field><Field label="حد التنبيه"><Input name="minStock" type="number" min="0" step="1" defaultValue="5" required /></Field><div className="flex items-end gap-2"><Button disabled={busy} type="submit">حفظ الصنف</Button><Button type="button" variant="outline" onClick={() => setShowForm(false)}>إلغاء</Button></div></form></CardContent></Card>}<div className="mb-4 flex max-w-sm items-center gap-2 rounded-xl border border-border bg-card px-3"><Search className="size-4 text-muted-foreground" /><Input className="border-0 shadow-none focus-visible:ring-0" value={query} onChange={e => setQuery(e.target.value)} placeholder="ابحث عن صنف أو رمز…" /></div><RecordsEmpty count={filteredProducts.length} icon={ShoppingBasket} title="الأصناف" detail="أضف منتجاتك وأسعار البيع وحدود المخزون؛ ستُحفظ في قاعدة البيانات الخاصة بحسابك." headers={['الصنف', 'الرمز والتصنيف', 'سعر البيع', 'المخزون']} rows={filteredProducts.map(p => [p.name, `${p.sku || '—'} · ${p.category || 'غير مصنف'}`, money(p.price), `${p.stock} ${p.unit}`])} /></>}
          {section === 'orders' && <>{showForm && <Card className="mb-5 border-primary/20"><CardContent className="p-5"><h2 className="mb-4 font-semibold">تسجيل طلب بيع</h2>{products.length ? <form onSubmit={addOrder} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"><Field label="اسم البقالة"><Input name="customerName" list="customer-options" required placeholder="اسم العميل" /><datalist id="customer-options">{customers.map(c => <option key={c.id} value={c.name} />)}</datalist></Field><Field label="الصنف"><select name="productId" required className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="">اختر الصنف</option>{products.map(p => <option key={p.id} value={p.id}>{p.name} — {money(p.price)} (متاح {p.stock})</option>)}</select></Field><Field label="الكمية"><Input name="quantity" type="number" min="1" step="1" required defaultValue="1" /></Field><Field label="المنطقة"><Input name="area" placeholder="المديرية / الحي" /></Field><Field label="طريقة السداد"><select name="paymentStatus" className="h-10 rounded-md border border-input bg-background px-3 text-sm"><option value="آجل">آجل</option><option value="نقدي">نقدي</option></select></Field><div className="flex gap-2 sm:col-span-2 lg:col-span-5"><Button disabled={busy} type="submit">حفظ الطلب وتحديث المخزون</Button><Button type="button" variant="outline" onClick={() => setShowForm(false)}>إلغاء</Button></div></form> : <EmptyPanel icon={Boxes} title="أضف أصنافاً أولاً" detail="يجب تسجيل منتج وسعره ورصيده قبل إنشاء طلب بيع." />}</CardContent></Card>}<RecordsEmpty count={orders.length} icon={ClipboardList} title="الطلبات والمبيعات" detail="الطلبات المسجلة مع إجماليها وحالة السداد والمنطقة." headers={['البقالة', 'المنطقة', 'تاريخ الطلب', 'الإجمالي', 'السداد']} rows={orders.map(o => [o.customerName, o.deliveryArea || '—', new Date(o.createdAt).toLocaleDateString('ar-YE'), money(o.total), o.paymentStatus])} /></>}
          {section === 'customers' && <>{showForm && <Card className="mb-5 border-primary/20"><CardContent className="p-5"><h2 className="mb-4 font-semibold">إضافة بقالة / عميل</h2><form onSubmit={addCustomer} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Field label="اسم البقالة"><Input name="name" required placeholder="اسم المتجر" /></Field><Field label="رقم الهاتف"><Input name="phone" type="tel" placeholder="اختياري" /></Field><Field label="المنطقة"><Input name="area" placeholder="المديرية / الحي" /></Field><div className="flex items-end gap-2"><Button disabled={busy}>حفظ العميل</Button><Button type="button" variant="outline" onClick={() => setShowForm(false)}>إلغاء</Button></div></form></CardContent></Card>}<RecordsEmpty count={customers.length} icon={Users} title="البقالات والعملاء" detail="سجّل عملاء التوزيع ومناطقهم وأرقام التواصل." headers={['اسم البقالة', 'الهاتف', 'المنطقة', 'الرصيد']} rows={customers.map(c => [c.name, c.phone || '—', c.area || '—', money(c.balance)])} /></>}
          {section === 'suppliers' && <>{showForm && <Card className="mb-5 border-primary/20"><CardContent className="p-5"><h2 className="mb-4 font-semibold">إضافة مورد / مصنع</h2><form onSubmit={addSupplier} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Field label="اسم المورد"><Input name="name" required placeholder="اسم المورد أو المصنع" /></Field><Field label="رقم الهاتف"><Input name="phone" type="tel" placeholder="اختياري" /></Field><Field label="نوع التوريد"><Input name="category" placeholder="مواد غذائية" /></Field><div className="flex items-end gap-2"><Button disabled={busy}>حفظ المورد</Button><Button type="button" variant="outline" onClick={() => setShowForm(false)}>إلغاء</Button></div></form></CardContent></Card>}<RecordsEmpty count={suppliers.length} icon={Factory} title="الموردون والمصانع" detail="احتفظ ببيانات الموردين وعلاقة الأصناف بمصادر التوريد." headers={['المورد', 'الهاتف', 'التخصص', 'المستحقات']} rows={suppliers.map(s => [s.name, s.phone || '—', s.category || '—', money(s.balance)])} /></>}
          {section === 'inventory' && <RecordsEmpty count={products.length} icon={Boxes} title="متابعة المخزون" detail="الأرصدة الفعلية للأصناف وحدود إعادة الطلب. يُخصم المخزون عند حفظ الطلبات." headers={['الصنف', 'رمز الصنف', 'الرصيد', 'حد التنبيه', 'الحالة']} rows={products.map(p => [p.name, p.sku || '—', `${p.stock} ${p.unit}`, `${p.minStock} ${p.unit}`, Number(p.stock) <= Number(p.minStock) ? 'يحتاج إعادة طلب' : 'متوفر'])} />}
        </div>
      </main>
    </div>}
  </div>
}

function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label className="grid gap-1.5 text-sm"><span className="font-medium">{label}</span>{children}</label> }
function EmptyPanel({ icon: Icon, title, detail }: { icon: typeof Boxes; title: string; detail: string }) { return <div className="grid min-h-40 place-items-center py-7 text-center"><div><span className="mx-auto mb-3 grid size-11 place-items-center rounded-xl bg-secondary text-secondary-foreground"><Icon className="size-5" /></span><p className="text-sm font-semibold">{title}</p><p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-muted-foreground">{detail}</p></div></div> }
function RecordsEmpty({ count, icon, title, detail, headers, rows }: { count: number; icon: typeof Boxes; title: string; detail: string; headers: string[]; rows: string[][] }) { return <Card className="border-border/70 shadow-sm"><CardContent className="p-5 sm:p-6"><div className="mb-5"><h2 className="font-semibold">{title}</h2><p className="mt-1 text-xs text-muted-foreground">{detail}</p></div>{count ? <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-right text-sm"><thead><tr>{headers.map(h => <th key={h} className="border-b border-border bg-secondary/50 px-3 py-3 font-medium text-muted-foreground">{h}</th>)}</tr></thead><tbody>{rows.map((row, i) => <tr key={`${row[0]}-${i}`} className="transition-colors hover:bg-secondary/30">{row.map((cell, j) => <td key={`${j}-${cell}`} className="border-b border-border/70 px-3 py-3.5">{cell}</td>)}</tr>)}</tbody></table></div> : <EmptyPanel icon={icon} title="لا توجد سجلات بعد" detail="هذه القائمة تعرض البيانات التي تدخلها أنت فقط، ولا تحتوي على بيانات تجريبية." />}</CardContent></Card> }
