import os
import requests
from agents.base_agent import BaseAgent

OCR_SERVICE_URL = os.getenv('OCR_SERVICE_URL', 'http://localhost:5004')


class PrescriptionAgent(BaseAgent):
    """
    Handles prescription analysis via the OCR service.
    Can be triggered by text (prescription ID) or by receiving extracted medicine data.
    """

    def execute(self, params: dict) -> dict:
        # If we already have extracted medicine data (from OCR pipeline), process it
        medicines = params.get('medicines', [])
        if medicines:
            return self._process_medicines(medicines, params)

        # If a prescription ID or text is given
        prescription_id = params.get('prescription_id', '')
        if prescription_id:
            return self._fetch_and_process(prescription_id)

        text = params.get('text', '')
        if text:
            return self._structure_text(text)

        return self.error('No prescription data provided. Supply prescription_id, medicines list, or text.')

    def _process_medicines(self, medicines: list, params: dict) -> dict:
        """Process a list of extracted medicines — check stock and trigger cart fill."""
        available = []
        unavailable = []
        for med in medicines:
            name = med.get('medicine_name', med.get('name', ''))
            if not name:
                continue
            # Check stock via inventory agent
            from agents.inventory_agent import InventoryAgent
            inv = InventoryAgent()
            res = inv.check_stock(name)
            if res.get('success'):
                available.append({'name': name, 'stock': res['data'].get('medicine', {}).get('stock', 0)})
            else:
                unavailable.append(name)

        msg = f"Prescription: {len(available)} medicines in stock, {len(unavailable)} not found."
        if unavailable:
            msg += f" Not found: {', '.join(unavailable)}"
        return self.success(msg, data={
            'available': available,
            'unavailable': unavailable,
            'total': len(medicines),
        })

    def _fetch_and_process(self, prescription_id: str) -> dict:
        """Fetch prescription from backend and check its medicines."""
        try:
            resp = self.api._request('GET', f'/prescriptions/{prescription_id}')
            if not resp:
                return self.error(f'Prescription {prescription_id} not found')
            extracted = resp.get('data', {}).get('extractedData', {})
            medicines = extracted.get('medicines', [])
            if not medicines:
                return self.error('No medicines extracted from prescription yet. Run OCR analysis first.')
            return self._process_medicines(medicines, {'prescription_id': prescription_id})
        except Exception as e:
            return self.error(f'Error fetching prescription: {e}')

    def _structure_text(self, text: str) -> dict:
        """Send raw text to OCR service for structuring."""
        try:
            resp = requests.post(
                f'{OCR_SERVICE_URL}/ocr/text-to-medicines',
                json={'text': text},
                timeout=30,
            )
            if resp.ok:
                data = resp.json()
                medicines = data.get('medicines', [])
                return self.success(f'Extracted {len(medicines)} medicines from text', data={'medicines': medicines})
            else:
                return self.error(f'OCR service error: {resp.status_code}')
        except requests.exceptions.ConnectionError:
            # OCR service not running — basic parse
            meds = [{'medicine_name': part.strip()} for part in text.split(',') if part.strip()]
            return self.success(f'Basic parse: {len(meds)} medicines', data={'medicines': meds})
        except Exception as e:
            return self.error(f'Text structuring error: {e}')
