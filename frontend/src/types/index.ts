export interface Chalet {
  id: number;
  name: string;
  code: string;
  location: string;
  city: string;
  description: string;
  rooms_count: number;
  bathrooms_count: number;
  capacity: number;
  status: "available" | "rented" | "maintenance";
  status_display: string;
  features: string[];
  notes: string;
  nightly_price: string;
  invoice_image: string | null;
  images: ChaletImage[];
  returned_to_owner_at: string | null;
  return_to_owner_notes: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ChaletImage {
  id: number;
  image: string;
  is_primary: boolean;
  caption: string;
}

export interface Owner {
  id: number;
  name: string;
  phone: string;
  email: string;
  notes: string;
}

export interface OwnerContract {
  id: number;
  chalet: number;
  chalet_name: string;
  owner: number;
  owner_name: string;
  daily_rate: string;
  start_date: string;
  end_date: string;
  days_count: number;
  total_cost: string;
  installments_count: number;
  installment_amount: number;
  installment_due_dates: string[];
  installment_amounts: string[];
  next_installment_due_date: string | null;
  next_installment_amount: string | null;
  payment_method: string;
  payment_status: string;
  paid_amount: string;
  remaining_amount: number;
  security_deposit_amount: string;
  security_deposit_paid: string;
  security_deposit_remaining: number;
  security_deposit_note: string;
  security_deposit_refunded_amount: string;
  security_deposit_refund_notes: string;
  security_deposit_refunded_at: string | null;
  payments: OwnerContractPayment[];
  invoice_image: string | null;
  notes: string;
}

export interface OwnerContractPayment {
  id: number;
  amount: string;
  notes: string;
  paid_at: string;
}

export interface Customer {
  id: number;
  name: string;
  phone: string;
  email: string;
  notes: string;
  bookings_count?: number;
}

export interface Booking {
  id: number;
  chalet: number;
  chalet_name: string;
  chalet_code: string;
  customer: number | null;
  customer_name: string;
  customer_phone: string;
  guests_count: number;
  check_in: string;
  check_out: string;
  days_count: number;
  nightly_price: string;
  discount: string;
  total_amount: string;
  final_amount: string;
  deposit: string;
  security_deposit_amount: string;
  remaining_amount: string;
  payment_status: string;
  status: string;
  profit: string;
  invoice_image: string | null;
  notes: string;
}

export interface Expense {
  id: number;
  chalet: number;
  chalet_name: string;
  expense_type: string;
  expense_type_display: string;
  custom_expense_type: string;
  amount: string;
  date: string;
  invoice_image: string | null;
  notes: string;
}

export interface CapitalVaultEntry {
  id: number;
  amount: string;
  note: string;
  created_at: string;
  updated_at: string;
}

export interface OutgoingEntry {
  id: number;
  amount: string;
  note: string;
  created_at: string;
  updated_at: string;
}

export interface Notification {
  id: number;
  title: string;
  message: string;
  notification_type: string;
  notification_type_display: string;
  priority: string;
  is_read: boolean;
  related_booking?: number | null;
  related_chalet?: number | null;
  booking_check_in?: string;
  booking_check_out?: string;
  booking_customer_name?: string;
  booking_customer_phone?: string;
  chalet_name?: string;
  created_at: string;
}

export interface AvailabilityBookedSlot {
  booking_id: number;
  chalet_id: number;
  chalet_name: string;
  customer_name: string;
  customer_phone: string;
  start: string;
  end: string;
}

export interface AvailabilityFreeSlot {
  chalet_id: number;
  chalet_name: string;
  start: string;
  end: string | null;
  is_open_ended?: boolean;
}

export interface AvailabilityOverview {
  booked: AvailabilityBookedSlot[];
  available: AvailabilityFreeSlot[];
}

export interface DashboardData {
  total_chalets: number;
  rented_chalets: number;
  available_chalets: number;
  total_revenue: number;
  total_expenses: number;
  owner_rental_costs: number;
  net_profit: number;
  total_bookings: number;
  monthly_stats: { month: string; revenue: number; count: number }[];
  latest_bookings: Booking[];
  top_chalets: { chalet__name: string; revenue: number; booking_count: number }[];
  profit_summary: ProfitSummary;
}

export interface ProfitSummary {
  total_revenue: number;
  total_expenses: number;
  total_owner_costs: number;
  net_profit: number;
  occupancy_rate: number;
  best_chalet: { chalet_name: string; net_profit: number } | null;
  chalets: ChaletProfit[];
}

export interface ChaletProfit {
  chalet_id: number;
  chalet_name: string;
  total_revenue: number;
  owner_cost: number;
  total_expenses: number;
  net_profit: number;
}

export interface CalendarEvent {
  id: string;
  type: "booking" | "owner_contract";
  title: string;
  start: string;
  end: string;
  chalet_id: number;
  chalet_name: string;
  status: string;
  color: string;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}
