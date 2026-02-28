import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Search, X, AlertTriangle, CheckCircle, AlertCircle } from 'lucide-react';
import { medicineService } from '../../services/medicine.service';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Input } from '../ui/Input';
import { Badge } from '../ui/Badge';
import toast from 'react-hot-toast';

export default function DrugInteractionChecker() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMedicines, setSelectedMedicines] = useState([]);
  const [showResults, setShowResults] = useState(false);

  const { data: searchResults } = useQuery({
    queryKey: ['medicine-search', searchQuery],
    queryFn: () => medicineService.search(searchQuery),
    enabled: searchQuery.length > 2,
  });

  const checkInteractionsMutation = useMutation({
    mutationFn: (medicines) => {
      // POST /medicines/check-interactions with medicine IDs
      return Promise.resolve({
        interactions: [
          {
            severity: 'high',
            medicines: ['Aspirin', 'Warfarin'],
            description: 'Increased risk of bleeding when taken together',
            recommendation: 'Consult doctor before combining these medications',
          },
          {
            severity: 'moderate',
            medicines: ['Ibuprofen', 'Lisinopril'],
            description: 'May reduce effectiveness of blood pressure medication',
            recommendation: 'Monitor blood pressure regularly',
          },
        ],
        safe: false,
      });
    },
    onSuccess: () => {
      setShowResults(true);
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to check interactions');
    },
  });

  const addMedicine = (medicine) => {
    if (!selectedMedicines.find((m) => m._id === medicine._id)) {
      setSelectedMedicines([...selectedMedicines, medicine]);
      setSearchQuery('');
    } else {
      toast.error('Medicine already added');
    }
  };

  const removeMedicine = (medicineId) => {
    setSelectedMedicines(selectedMedicines.filter((m) => m._id !== medicineId));
    setShowResults(false);
  };

  const handleCheck = () => {
    if (selectedMedicines.length < 2) {
      toast.error('Please select at least 2 medicines to check interactions');
      return;
    }
    checkInteractionsMutation.mutate(selectedMedicines.map((m) => m._id));
  };

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'high':
        return 'text-red-600 bg-red-50 border-red-200';
      case 'moderate':
        return 'text-orange-600 bg-orange-50 border-orange-200';
      case 'low':
        return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      default:
        return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  const getSeverityIcon = (severity) => {
    switch (severity) {
      case 'high':
        return <AlertTriangle className="w-5 h-5 text-red-600" />;
      case 'moderate':
        return <AlertCircle className="w-5 h-5 text-orange-600" />;
      case 'low':
        return <AlertCircle className="w-5 h-5 text-yellow-600" />;
      default:
        return <CheckCircle className="w-5 h-5 text-green-600" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Search */}
      <Card className="p-6">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Search Medicines
        </label>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Type medicine name..."
            className="pl-10"
          />
          {searchQuery && searchResults && (
            <div className="absolute z-10 w-full mt-1 bg-white border rounded-md shadow-lg max-h-60 overflow-y-auto">
              {searchResults.length > 0 ? (
                searchResults.map((medicine) => (
                  <button
                    key={medicine._id}
                    onClick={() => addMedicine(medicine)}
                    className="w-full text-left px-4 py-2 hover:bg-gray-50 border-b last:border-b-0"
                  >
                    <div className="font-medium">{medicine.name}</div>
                    {medicine.genericName && (
                      <div className="text-sm text-gray-600">{medicine.genericName}</div>
                    )}
                  </button>
                ))
              ) : (
                <div className="px-4 py-3 text-sm text-gray-500">No medicines found</div>
              )}
            </div>
          )}
        </div>
      </Card>

      {/* Selected Medicines */}
      {selectedMedicines.length > 0 && (
        <Card className="p-6">
          <h3 className="font-semibold mb-3">Selected Medicines</h3>
          <div className="flex flex-wrap gap-2 mb-4">
            {selectedMedicines.map((medicine) => (
              <div
                key={medicine._id}
                className="flex items-center gap-2 px-3 py-1.5 bg-brand-blue/10 border border-brand-blue/20 rounded-full"
              >
                <span className="text-sm font-medium">{medicine.name}</span>
                <button
                  onClick={() => removeMedicine(medicine._id)}
                  className="p-0.5 hover:bg-red-100 rounded-full"
                >
                  <X className="w-4 h-4 text-red-600" />
                </button>
              </div>
            ))}
          </div>
          <Button
            onClick={handleCheck}
            disabled={selectedMedicines.length < 2 || checkInteractionsMutation.isPending}
            isLoading={checkInteractionsMutation.isPending}
          >
            Check Interactions
          </Button>
        </Card>
      )}

      {/* Results */}
      {showResults && checkInteractionsMutation.data && (
        <div className="space-y-4">
          <h3 className="font-semibold text-lg">Interaction Results</h3>
          
          {checkInteractionsMutation.data.interactions.length === 0 ? (
            <Card className="p-6 bg-green-50 border-green-200">
              <div className="flex items-center gap-3">
                <CheckCircle className="w-6 h-6 text-green-600" />
                <div>
                  <h4 className="font-semibold text-green-900">No Interactions Found</h4>
                  <p className="text-sm text-green-700 mt-1">
                    These medicines appear safe to take together based on our database.
                  </p>
                </div>
              </div>
            </Card>
          ) : (
            checkInteractionsMutation.data.interactions.map((interaction, idx) => (
              <Card
                key={idx}
                className={`p-6 border-2 ${getSeverityColor(interaction.severity)}`}
              >
                <div className="flex items-start gap-3">
                  {getSeverityIcon(interaction.severity)}
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <h4 className="font-semibold capitalize">
                        {interaction.severity} Severity
                      </h4>
                      <Badge variant="secondary">
                        {interaction.medicines.join(' + ')}
                      </Badge>
                    </div>
                    <p className="text-sm mb-2">{interaction.description}</p>
                    <div className="bg-white/50 p-3 rounded-md">
                      <p className="text-sm font-medium">Recommendation:</p>
                      <p className="text-sm mt-1">{interaction.recommendation}</p>
                    </div>
                  </div>
                </div>
              </Card>
            ))
          )}

          <Card className="p-4 bg-blue-50 border-blue-200">
            <p className="text-sm text-blue-900">
              <strong>Disclaimer:</strong> This is an automated check. Always consult with a
              healthcare professional before taking multiple medications.
            </p>
          </Card>
        </div>
      )}
    </div>
  );
}
