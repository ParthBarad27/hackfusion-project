import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit, Trash2, Upload, Search } from 'lucide-react';
import { adminService } from '../../services/admin.service';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Spinner } from '../../components/ui/Spinner';
import { Modal } from '../../components/ui/Modal';
import { Pagination } from '../../components/ui/Pagination';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { getMedicineIcon, formatCurrency } from '../../utils/format';
import toast from 'react-hot-toast';
import { useForm } from 'react-hook-form';

export default function AdminMedicinesPage() {
  const queryClient = useQueryClient();
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedMedicine, setSelectedMedicine] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [page, setPage] = useState(1);

  const { register, handleSubmit, reset } = useForm();

  const { data: medicines, isLoading } = useQuery({
    queryKey: ['admin-medicines', searchQuery, categoryFilter, page],
    queryFn: () => adminService.getMedicines({
      search: searchQuery || undefined,
      category: categoryFilter !== 'all' ? categoryFilter : undefined,
      page,
      limit: 15,
    }),
  });

  const createMutation = useMutation({
    mutationFn: adminService.createMedicine,
    onSuccess: () => {
      queryClient.invalidateQueries(['admin-medicines']);
      toast.success('Medicine added successfully');
      setAddModalOpen(false);
      reset();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }) => adminService.updateMedicine(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['admin-medicines']);
      toast.success('Medicine updated successfully');
      setEditModalOpen(false);
      setSelectedMedicine(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: adminService.deleteMedicine,
    onSuccess: () => {
      queryClient.invalidateQueries(['admin-medicines']);
      toast.success('Medicine deleted successfully');
      setDeleteDialogOpen(false);
      setSelectedMedicine(null);
    },
  });

  const medicinesList = Array.isArray(medicines?.items) 
    ? medicines.items 
    : Array.isArray(medicines?.data) 
      ? medicines.data 
      : Array.isArray(medicines) 
        ? medicines 
        : [];
  
  const totalItems = medicines?.total || medicinesList.length || 0;
  const totalPages = medicines?.totalPages || Math.ceil(totalItems / 15) || 1;

  const onAddSubmit = (data) => {
    createMutation.mutate(data);
  };

  const onEditSubmit = (data) => {
    if (!selectedMedicine) return;
    updateMutation.mutate({ id: selectedMedicine._id, data });
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-['Fraunces'] text-3xl font-bold text-brand.blue border-b-4 border-brand.green pb-4">Medicines Management</h1>
          <p className="mt-1 text-sm text-gray-600">Manage medicine catalog ({totalItems} medicines)</p>
        </div>
        <Button variant="primary" onClick={() => setAddModalOpen(true)} icon={Plus}>
          Add Medicine
        </Button>
      </div>

      <Card className="p-4">
        <div className="flex flex-wrap gap-4">
          <div className="flex-1 min-w-[200px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search medicines..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-4 text-sm focus:border-brand.blue focus:outline-none"
              />
            </div>
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm focus:border-brand.blue focus:outline-none"
          >
            <option value="all">All Categories</option>
            <option value="Pain Relief">Pain Relief</option>
            <option value="Antibiotics">Antibiotics</option>
            <option value="Cardiac Care">Cardiac Care</option>
            <option value="Diabetes Care">Diabetes Care</option>
            <option value="Vitamins">Vitamins</option>
            <option value="Skin Care">Skin Care</option>
          </select>
        </div>
      </Card>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="border-b border-gray-200 bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">Medicine</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">Category</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">Form</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">Stock</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">Price</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">Rx Required</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {medicinesList.map((medicine) => {
                const { Icon, bgColor, iconColor } = getMedicineIcon(medicine.form);
                return (
                  <tr key={medicine._id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${bgColor}`}>
                          <Icon className={`h-5 w-5 ${iconColor}`} />
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">{medicine.name}</p>
                          <p className="text-xs text-gray-500">{medicine.genericName || 'N/A'}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">{medicine.category || 'N/A'}</td>
                    <td className="px-4 py-3 text-sm text-gray-600 capitalize">{medicine.form}</td>
                    <td className="px-4 py-3 text-sm text-gray-900">{medicine.stockQuantity} units</td>
                    <td className="px-4 py-3 text-sm font-medium text-gray-900">{formatCurrency(medicine.price)}</td>
                    <td className="px-4 py-3">
                      <Badge variant={medicine.prescriptionRequired ? 'warning' : 'success'} size="sm">
                        {medicine.prescriptionRequired ? 'Yes' : 'No'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            setSelectedMedicine(medicine);
                            setEditModalOpen(true);
                          }}
                          className="rounded-lg p-2 text-gray-600 hover:bg-gray-100"
                        >
                          <Edit className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => {
                            setSelectedMedicine(medicine);
                            setDeleteDialogOpen(true);
                          }}
                          className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {totalPages > 1 && (
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          totalItems={totalItems}
          limit={15}
          onPageChange={setPage}
        />
      )}

      <Modal isOpen={addModalOpen} onClose={() => { setAddModalOpen(false); reset(); }} title="Add Medicine">
        <form onSubmit={handleSubmit(onAddSubmit)} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">Name *</label>
              <input {...register('name', { required: true })} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand.blue focus:outline-none" />
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">Generic Name</label>
              <input {...register('genericName')} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand.blue focus:outline-none" />
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">Form *</label>
              <select {...register('form', { required: true })} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand.blue focus:outline-none">
                <option value="">Select...</option>
                <option value="tablet">Tablet</option>
                <option value="syrup">Syrup</option>
                <option value="capsule">Capsule</option>
                <option value="injection">Injection</option>
              </select>
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">Price *</label>
              <input type="number" step="0.01" {...register('price', { required: true })} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand.blue focus:outline-none" />
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">Stock *</label>
              <input type="number" {...register('stockQuantity', { required: true })} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand.blue focus:outline-none" />
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">Category</label>
              <input {...register('category')} className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand.blue focus:outline-none" />
            </div>
          </div>
          <div className="flex gap-3">
            <Button type="button" variant="secondary" className="flex-1" onClick={() => { setAddModalOpen(false); reset(); }}>Cancel</Button>
            <Button type="submit" variant="primary" className="flex-1" loading={createMutation.isPending}>Add Medicine</Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={deleteDialogOpen}
        onClose={() => { setDeleteDialogOpen(false); setSelectedMedicine(null); }}
        onConfirm={() => deleteMutation.mutate(selectedMedicine._id)}
        title="Delete Medicine"
        message={`Are you sure you want to delete ${selectedMedicine?.name}?`}
        confirmText="Delete"
        confirmVariant="danger"
        loading={deleteMutation.isPending}
      />
    </div>
  );
}

