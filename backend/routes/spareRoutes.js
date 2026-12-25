import express from 'express';
import SparePart from '../models/SparePart.js';

const router = express.Router();

const normalizeSpareName = (value = '') => String(value || '').trim();
const getOutletFilter = (req) => {
  const outletId = String(req.query.outletId || req.body?.outletId || '').trim();
  return outletId ? { outletId } : {};
};

const findExistingSpare = async (payload, req) => {
  const name = normalizeSpareName(payload.name);

  if (!name) return null;

  const query = {
    name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
    ...getOutletFilter(req)
  };

  return SparePart.findOne(query).sort({ updatedAt: -1 });
};

// GET all spare parts
router.get('/', async (req, res) => {
  try {
    const spares = await SparePart.find(getOutletFilter(req)).sort({ createdAt: -1 });
    res.json(spares);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST add a new spare part or update existing stock if it already exists
router.post('/', async (req, res) => {
  try {
    const payload = { ...req.body };
    const name = normalizeSpareName(payload.name);
    const qty = Number(payload.quantity ?? 0);
    const hasUnitCost = payload.cost !== undefined && payload.cost !== null && payload.cost !== '';
    const unitCost = hasUnitCost ? Number(payload.cost) : null;

    if (!name || Number.isNaN(qty)) {
      return res.status(400).json({ error: 'Part name and valid quantity are required' });
    }
    if (hasUnitCost && (!Number.isFinite(unitCost) || unitCost < 0)) {
      return res.status(400).json({ error: 'Unit cost must be a valid non-negative number' });
    }

    const existing = await findExistingSpare(payload, req);

    if (existing) {
      existing.name = name;
      const previousQuantity = Number(existing.quantity || 0);
      existing.quantity = previousQuantity + qty;
      if (unitCost !== null && qty > 0) {
        const additions = existing.stockAdditions || [];
        const pricedAdditionCosts = additions
          .map(addition => addition.unitCost)
          .filter(cost => cost !== null && cost !== undefined && Number.isFinite(Number(cost)))
          .map(Number);
        const storedAverageCost = existing.cost !== null &&
          existing.cost !== undefined &&
          Number.isFinite(Number(existing.cost))
          ? Number(existing.cost)
          : null;
        const hasPriorCost = pricedAdditionCosts.length > 0 ||
          (storedAverageCost !== null && storedAverageCost !== 0);
        const legacyAdditions = additions.filter(addition => addition.unitCost === undefined);
        const legacyAdditionCount = hasPriorCost ? legacyAdditions.length : 0;
        if (!hasPriorCost) legacyAdditions.forEach(addition => { addition.unitCost = null; });
        const previousAverageCost = storedAverageCost ??
          (pricedAdditionCosts.length
            ? pricedAdditionCosts.reduce((sum, cost) => sum + cost, 0) / pricedAdditionCosts.length
            : null);
        const additionCount = pricedAdditionCosts.length +
          (hasPriorCost ? legacyAdditionCount || (additions.length ? 0 : 1) : 0);
        const previousCostTotal = previousAverageCost === null ? 0 : previousAverageCost * additionCount;
        existing.cost = (previousCostTotal + unitCost) / (additionCount + 1);
      }
      if (qty > 0) {
        existing.stockAdditions.push({
          quantity: qty,
          dateAdded: payload.dateAdded || new Date(),
          unitCost
        });
      }

      existing.code = '';
      existing.machineType = '';

      if (payload.unit) existing.unit = payload.unit;
      if (payload.supplier !== undefined && payload.supplier !== null) existing.supplier = payload.supplier;
      if (payload.minStock !== undefined && payload.minStock !== null) existing.minStock = Number(payload.minStock) || 0;
      if (payload.remarks !== undefined && payload.remarks !== null) existing.remarks = payload.remarks;
      if (payload.dateAdded) existing.dateAdded = payload.dateAdded;

      await existing.save();
      return res.status(200).json({ ...existing.toObject(), merged: true });
    }

    const newSpare = new SparePart({
      ...payload,
      outletId: String(payload.outletId || req.query.outletId || '').trim() || null,
      name,
      code: '',
      machineType: '',
      cost: unitCost,
      quantity: qty,
      stockAdditions: qty > 0 ? [{
        quantity: qty,
        dateAdded: payload.dateAdded || new Date(),
        unitCost
      }] : []
    });
    await newSpare.save();
    res.status(201).json({ ...newSpare.toObject(), merged: false });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Update spare-part details without changing stock or its addition history.
router.put('/:id', async (req, res) => {
  try {
    const name = normalizeSpareName(req.body.name);
    const hasUnitCost = req.body.cost !== undefined && req.body.cost !== null && req.body.cost !== '';
    const unitCost = hasUnitCost ? Number(req.body.cost) : null;

    if (!name) return res.status(400).json({ error: 'Part name is required' });
    if (hasUnitCost && (!Number.isFinite(unitCost) || unitCost < 0)) {
      return res.status(400).json({ error: 'Unit cost must be a valid non-negative number' });
    }

    const outletFilter = getOutletFilter(req);
    const duplicate = await SparePart.findOne({
      _id: { $ne: req.params.id },
      name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
      ...outletFilter
    });
    if (duplicate) return res.status(409).json({ error: 'Another spare part already uses this name' });

    const spare = await SparePart.findOne({ _id: req.params.id, ...outletFilter });
    if (!spare) return res.status(404).json({ error: 'Part not found' });

    spare.name = name;
    spare.unit = String(req.body.unit || spare.unit || 'Pcs');
    spare.cost = unitCost;
    spare.supplier = String(req.body.supplier || '').trim();
    spare.minStock = Number(req.body.minStock) || 0;
    spare.dateAdded = req.body.dateAdded || spare.dateAdded;
    spare.remarks = String(req.body.remarks || '').trim();
    await spare.save();
    res.json(spare);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// POST issue stock to a machine
router.post('/:id/issue', async (req, res) => {
  try {
    const { machineNo, qtyIssued, dateIssued, issuedTo, remarks } = req.body;
    const qty = Number(qtyIssued);

    const spare = await SparePart.findById(req.params.id);
    if (!spare) return res.status(404).json({ error: 'Part not found' });

    if (spare.quantity < qty) {
      return res.status(400).json({ error: `Insufficient stock! Current stock: ${spare.quantity}` });
    }

    spare.quantity -= qty;
    spare.issuances.push({
      machineNo,
      qtyIssued: qty,
      dateIssued,
      issuedTo,
      remarks,
      unitCost: spare.cost
    });
    await spare.save();

    res.json(spare);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE an issuance record (and restore inventory)
router.delete('/:id/issue/:issueId', async (req, res) => {
  try {
    const spare = await SparePart.findById(req.params.id);
    if (!spare) return res.status(404).json({ error: 'Part not found' });

    const issuance = spare.issuances.id(req.params.issueId);
    if (issuance) {
      spare.quantity += issuance.qtyIssued;
      issuance.deleteOne();
      await spare.save();
    }
    res.json(spare);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE a spare part
router.delete('/:id', async (req, res) => {
  try {
    await SparePart.findOneAndDelete({ _id: req.params.id, ...getOutletFilter(req) });
    res.json({ message: 'Deleted spare part' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;