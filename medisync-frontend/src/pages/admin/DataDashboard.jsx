import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Users, ShoppingCart, DollarSign, Pill, Search } from 'lucide-react';
import { adminService } from '../../services/admin.service';
import { medicineService } from '../../services/medicine.service';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Spinner } from '../../components/ui/Spinner';
import { UltraMathBackground } from '../../components/ui';
import { formatCurrency, formatDate } from '../../utils/format';

const SearchInput = ({ placeholder, value, onChange }) => (
  <div className="relative flex-1">
    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
    <input
      type="text"
      placeholder={placeholder}
      value={value}
      onChange={onChange}
      className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-4 text-sm focus:border-brand.blue focus:outline-none"
    />
  </div>
);

export default function DataDashboard() {
  const [userPage, setUserPage] = useState(1);
  const [medicinePage, setMedicinePage] = useState(1);
  const [userSearch, setUserSearch] = useState('');
  const [medicineSearch, setMedicineSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');

  // Fetch Users
  const { data: usersData, isLoading: usersLoading } = useQuery({
    queryKey: ['all-users', userPage, userSearch, userRoleFilter],
    queryFn: () =>
      adminService.getUsers({
        page: userPage,
        limit: 10,
        search: userSearch || undefined,
        role: userRoleFilter !== 'all' ? userRoleFilter : undefined,
      }),
  });

  // Fetch Medicines
  const { data: medicinesData, isLoading: medicinesLoading } = useQuery({
    queryKey: ['all-medicines', medicinePage, medicineSearch],
    queryFn: () =>
      medicineService.list({
        page: medicinePage,
        limit: 10,
        search: medicineSearch || undefined,
      }),
  });

  // Fetch Order Analytics
  const { data: analyticsData, isLoading: analyticsLoading } = useQuery({
    queryKey: ['order-analytics'],
    queryFn: () => adminService.getOrderAnalytics(),
  });

  // Extract data
  const users = usersData?.data?.users || [];
  const userPagination = usersData?.data?.pagination;

  const medicines = medicinesData?.data?.medicines || [];
  const medicinePagination = medicinesData?.data?.pagination;

  // Analytics data
  const analytics = analyticsData?.data || {};
  const ordersByStatus = analytics.ordersByStatus || [];
  const topMedicines = analytics.topMedicines || [];

  // Calculate totals
  const totalOrders = ordersByStatus.reduce((sum, item) => sum + (item.count || 0), 0);
  const totalRevenue = ordersByStatus.reduce((sum, item) => sum + (item.totalRevenue || 0), 0);

  const stats = [
    { label: 'Total Users', value: userPagination?.total || 0, icon: Users, color: 'blue' },
    { label: 'Total Medicines', value: medicinePagination?.total || 0, icon: Pill, color: 'green' },
    { label: 'Total Orders', value: totalOrders, icon: ShoppingCart, color: 'purple' },
    { label: 'Total Revenue', value: formatCurrency(totalRevenue), icon: DollarSign, color: 'amber', isAmount: true },
  ];

  return (
    <div className="relative min-h-screen space-y-6 bg-gradient-to-br from-brand.white via-brand.blue/5 to-brand.green/5 p-6">
      <div className="absolute inset-0 -z-10">
        <UltraMathBackground intensity="low" />
      </div>

      {/* Header */}
      <div className="animate-fadeInUp">
        <h1 className="font-bold text-4xl text-brand.blue border-b-4 border-brand.green pb-3">
          📊 MongoDB Data Dashboard
        </h1>
        <p className="mt-2 text-sm font-medium text-gray-600">
          Complete database visibility across all collections
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <Card key={idx} className="p-6 bg-white shadow-lg hover:shadow-xl transition-shadow">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-gray-600 text-sm font-medium">{stat.label}</p>
                  <p className={`${stat.isAmount ? 'text-2xl' : 'text-3xl'} font-bold text-gray-900 mt-2`}>
                    {stat.isAmount ? stat.value : typeof stat.value === 'number' ? stat.value.toLocaleString() : stat.value}
                  </p>
                </div>
                <div className={`p-3 rounded-lg bg-${stat.color}-100`}>
                  <Icon className={`h-6 w-6 text-${stat.color}-600`} />
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Users Table */}
      <Card className="p-6 bg-white shadow-lg">
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-bold text-2xl text-gray-900">👥 Users ({userPagination?.total || 0})</h2>
        </div>

        <div className="space-y-4 mb-6">
          <SearchInput
            placeholder="Search users by name, email, or phone..."
            value={userSearch}
            onChange={(e) => {
              setUserSearch(e.target.value);
              setUserPage(1);
            }}
          />
          <div className="flex gap-2 flex-wrap">
            {['all', 'user', 'pharmacist', 'admin'].map((role) => (
              <Button
                key={role}
                size="sm"
                variant={userRoleFilter === role ? 'primary' : 'outline'}
                onClick={() => {
                  setUserRoleFilter(role);
                  setUserPage(1);
                }}
                className="capitalize"
              >
                {role}
              </Button>
            ))}
          </div>
        </div>

        {usersLoading ? (
          <div className="flex justify-center py-8"><Spinner size="md" /></div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold text-gray-900">Name</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-900">Email</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-900">Role</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-900">Phone</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-900">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {users.length > 0 ? (
                    users.map((user) => (
                      <tr key={user._id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 font-medium text-gray-900">{user.name}</td>
                        <td className="px-4 py-3 text-gray-600">{user.email}</td>
                        <td className="px-4 py-3">
                          <Badge
                            className={`capitalize ${
                              user.role === 'admin'
                                ? 'bg-red-100 text-red-700'
                                : user.role === 'pharmacist'
                                ? 'bg-blue-100 text-blue-700'
                                : 'bg-green-100 text-green-700'
                            }`}
                          >
                            {user.role}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-gray-600">{user.phone || 'N/A'}</td>
                        <td className="px-4 py-3">
                          <Badge className={user.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}>
                            {user.isActive ? 'Active' : 'Inactive'}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="5" className="px-4 py-8 text-center text-gray-500">
                        No users found
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {userPagination && userPagination.pages > 1 && (
              <div className="flex items-center justify-between mt-6 pt-6 border-t border-gray-200">
                <p className="text-sm text-gray-600">
                  Page {userPage} of {userPagination.pages}
                </p>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={userPage === 1} onClick={() => setUserPage(userPage - 1)}>
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={userPage === userPagination.pages}
                    onClick={() => setUserPage(userPage + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      {/* Medicines Table */}
      <Card className="p-6 bg-white shadow-lg">
        <div className="flex items-center justify-between mb-6">
          <h2 className="font-bold text-2xl text-gray-900">💊 Medicines ({medicinePagination?.total || 0})</h2>
        </div>

        <div className="space-y-4 mb-6">
          <SearchInput
            placeholder="Search medicines by name..."
            value={medicineSearch}
            onChange={(e) => {
              setMedicineSearch(e.target.value);
              setMedicinePage(1);
            }}
          />
        </div>

        {medicinesLoading ? (
          <div className="flex justify-center py-8"><Spinner size="md" /></div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3 text-left font-semibold text-gray-900">Name</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-900">Generic Name</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-900">Price</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-900">Stock</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-900">Category</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-900">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {medicines.length > 0 ? (
                    medicines.map((medicine) => (
                      <tr key={medicine._id} className="hover:bg-gray-50">
                        <td className="px-4 py-3 font-medium text-gray-900">{medicine.name}</td>
                        <td className="px-4 py-3 text-gray-600">{medicine.genericName || 'N/A'}</td>
                        <td className="px-4 py-3 font-semibold text-brand.green">{formatCurrency(medicine.price)}</td>
                        <td className="px-4 py-3 text-gray-600">{medicine.stockQuantity || 0}</td>
                        <td className="px-4 py-3 text-gray-600">{medicine.category || 'N/A'}</td>
                        <td className="px-4 py-3">
                          <Badge className={medicine.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}>
                            {medicine.isActive ? 'Active' : 'Inactive'}
                          </Badge>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="6" className="px-4 py-8 text-center text-gray-500">
                        No medicines found
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {medicinePagination && medicinePagination.pages > 1 && (
              <div className="flex items-center justify-between mt-6 pt-6 border-t border-gray-200">
                <p className="text-sm text-gray-600">
                  Page {medicinePage} of {medicinePagination.pages}
                </p>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={medicinePage === 1} onClick={() => setMedicinePage(medicinePage - 1)}>
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={medicinePage === medicinePagination.pages}
                    onClick={() => setMedicinePage(medicinePage + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      {/* Order Analytics */}
      <Card className="p-6 bg-white shadow-lg">
        <h2 className="font-bold text-2xl text-gray-900 mb-6">📈 Order Analytics</h2>

        {analyticsLoading ? (
          <div className="flex justify-center py-8">
            <Spinner size="md" />
          </div>
        ) : (
          <div className="space-y-6">
            {/* Orders by Status */}
            <div>
              <h3 className="font-semibold text-lg text-gray-900 mb-4">Orders by Status</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {ordersByStatus.length > 0 ? (
                  ordersByStatus.map((item, idx) => (
                    <div key={idx} className="p-4 bg-gradient-to-br from-blue-50 to-green-50 rounded-lg border border-gray-100">
                      <p className="text-sm font-medium text-gray-600 capitalize">{item._id}</p>
                      <p className="text-2xl font-bold text-gray-900 mt-2">{item.count}</p>
                      <p className="text-xs text-gray-600 mt-1">Revenue: {formatCurrency(item.totalRevenue)}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-gray-500">No order data available</p>
                )}
              </div>
            </div>

            {/* Top Medicines */}
            {topMedicines.length > 0 && (
              <div>
                <h3 className="font-semibold text-lg text-gray-900 mb-4">Top 10 Medicines by Orders</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="px-4 py-3 text-left font-semibold text-gray-900">Medicine Name</th>
                        <th className="px-4 py-3 text-left font-semibold text-gray-900">Total Quantity Ordered</th>
                        <th className="px-4 py-3 text-left font-semibold text-gray-900">Price</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {topMedicines.map((item) => (
                        <tr key={item._id} className="hover:bg-gray-50">
                          <td className="px-4 py-3 font-medium text-gray-900">{item.medicine?.name || 'N/A'}</td>
                          <td className="px-4 py-3 text-gray-600">{item.totalQuantity} units</td>
                          <td className="px-4 py-3 font-semibold text-brand.green">{formatCurrency(item.medicine?.price || 0)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
