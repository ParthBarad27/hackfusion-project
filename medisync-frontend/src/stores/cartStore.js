import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const useCartStore = create(
  persist(
    (set, get) => ({
      items: [],
      prescriptionsUploaded: {}, // Track uploaded prescriptions by medicineId
      
      addItem: (medicine) => {
        const { items } = get();
        // Support both _id (MongoDB) and id (sample data)
        const medicineId = medicine._id || medicine.id;
        const existingItem = items.find((item) => (item._id || item.id) === medicineId);
        
        if (existingItem) {
          set({
            items: items.map((item) =>
              (item._id || item.id) === medicineId
                ? { ...item, quantity: item.quantity + 1 }
                : item
            ),
          });
        } else {
          set({
            items: [...items, { ...medicine, quantity: 1 }],
          });
        }
      },
      
      removeItem: (medicineId) => {
        set({
          items: get().items.filter((item) => (item._id || item.id) !== medicineId),
        });
      },
      
      updateQuantity: (medicineId, quantity) => {
        if (quantity <= 0) {
          get().removeItem(medicineId);
          return;
        }
        
        set({
          items: get().items.map((item) =>
            (item._id || item.id) === medicineId ? { ...item, quantity } : item
          ),
        });
      },

      // Mark prescription as uploaded for a medicine
      setPrescriptionUploaded: (medicineId, uploaded = true) => {
        set((state) => ({
          prescriptionsUploaded: {
            ...state.prescriptionsUploaded,
            [medicineId]: uploaded,
          },
        }));
      },

      // Check if all prescription-required medicines have prescriptions uploaded
      hasAllRequiredPrescriptions: () => {
        const { items, prescriptionsUploaded } = get();
        return items.every(
          (item) =>
            !item.prescriptionRequired || prescriptionsUploaded[item._id || item.id]
        );
      },

      // Get list of medicines that need prescriptions but don't have them
      getUnfulfilledPrescriptionMedicines: () => {
        const { items, prescriptionsUploaded } = get();
        return items.filter(
          (item) =>
            item.prescriptionRequired && !prescriptionsUploaded[item._id || item.id]
        );
      },
      
      clearCart: () => {
        set({ items: [], prescriptionsUploaded: {} });
      },
      
      getTotal: () => {
        return get().items.reduce(
          (total, item) => total + (item.price * item.quantity),
          0
        );
      },
      
      getItemCount: () => {
        return get().items.reduce((count, item) => count + item.quantity, 0);
      },
    }),
    {
      name: 'cart-storage',
    }
  )
);

export default useCartStore;
