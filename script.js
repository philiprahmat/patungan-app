(function () {
  'use strict';

  const STORAGE_KEY = 'split_bill_patungan_v1';

  const createDefaultState = () => ({
    eventName: '',
    transferNote: '',
    participants: [], // { id, name }
    items: [], // { id, name, price, qty, assigneeIds: [] }
    extraFeeType: 'nominal', // 'nominal' | 'percent'
    extraFeeValue: 0,
    discountValue: 0,
    splitMode: 'proportional', // 'proportional' | 'equal'
    roundingMode: 'none', // 'none' | '500' | '1000'
  });

  let state = loadState();
  // Temporary selection for the "Add Item" form
  let newItemAssigneeIds = new Set();

  // DOM References
  const el = {
    eventName: document.getElementById('event-name'),
    transferNote: document.getElementById('transfer-note'),
    participantForm: document.getElementById('participant-form'),
    participantName: document.getElementById('participant-name'),
    participantCountBadge: document.getElementById('participant-count-badge'),
    participantWarning: document.getElementById('participant-warning'),
    participantList: document.getElementById('participant-list'),
    participantEmpty: document.getElementById('participant-empty'),

    itemForm: document.getElementById('item-form'),
    itemName: document.getElementById('item-name'),
    itemPrice: document.getElementById('item-price'),
    itemQty: document.getElementById('item-qty'),
    newItemParticipants: document.getElementById('new-item-participants'),
    btnSelectAllNew: document.getElementById('btn-select-all-new'),
    btnClearAllNew: document.getElementById('btn-clear-all-new'),
    itemFormError: document.getElementById('item-form-error'),
    itemCountBadge: document.getElementById('item-count-badge'),
    unassignedItemWarning: document.getElementById('unassigned-item-warning'),
    itemList: document.getElementById('item-list'),
    itemEmpty: document.getElementById('item-empty'),

    extraFeeType: document.getElementById('extra-fee-type'),
    extraFeeValue: document.getElementById('extra-fee-value'),
    extraFeePreview: document.getElementById('extra-fee-preview'),
    discountValue: document.getElementById('discount-value'),
    splitMode: document.getElementById('split-mode'),
    roundingMode: document.getElementById('rounding-mode'),

    summaryAlerts: document.getElementById('summary-alerts'),
    sumSubtotal: document.getElementById('sum-subtotal'),
    sumFee: document.getElementById('sum-fee'),
    sumDiscount: document.getElementById('sum-discount'),
    sumGrandRaw: document.getElementById('sum-grand-raw'),
    sumRoundedRow: document.getElementById('sum-rounded-row'),
    sumRoundingDiff: document.getElementById('sum-rounding-diff'),
    sumGrandRounded: document.getElementById('sum-grand-rounded'),
    sumPaid: document.getElementById('sum-paid'),
    sumUnpaid: document.getElementById('sum-unpaid'),
    personBreakdown: document.getElementById('person-breakdown'),
    btnCopySummary: document.getElementById('btn-copy-summary'),
    btnCopyLink: document.getElementById('btn-copy-link'),
    btnResetAll: document.getElementById('btn-reset-all'),
    copyStatus: document.getElementById('copy-status'),
  };

  function generateId(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function formatRupiah(amount) {
    const rounded = Math.round(Number(amount) || 0);
    const abs = Math.abs(rounded).toLocaleString('id-ID');
    return rounded < 0 ? `-Rp${abs}` : `Rp${abs}`;
  }

  function formatSignedDiff(amount) {
    const rounded = Math.round(Number(amount) || 0);
    if (rounded === 0) return 'Rp0';
    const abs = Math.abs(rounded).toLocaleString('id-ID');
    return rounded > 0 ? `+Rp${abs}` : `-Rp${abs}`;
  }

  function sanitizeNumber(value, min = 0) {
    const num = Number(value);
    if (!Number.isFinite(num) || num < min) return min;
    return num;
  }

  function sanitizeState(parsed) {
    const fallback = createDefaultState();
    if (!parsed || typeof parsed !== 'object') return fallback;

    const participants = Array.isArray(parsed.participants)
      ? parsed.participants
          .filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string' && p.name.trim())
          .map((p) => ({
            id: p.id,
            name: p.name.trim(),
            paid: Boolean(p.paid),
          }))
      : [];
    const validIds = new Set(participants.map((p) => p.id));

    const items = Array.isArray(parsed.items)
      ? parsed.items
          .filter((item) => item && typeof item.id === 'string' && typeof item.name === 'string' && item.name.trim())
          .map((item) => ({
            id: item.id,
            name: item.name.trim(),
            price: sanitizeNumber(item.price, 0),
            qty: Math.max(1, Math.round(sanitizeNumber(item.qty, 1))),
            assigneeIds: Array.isArray(item.assigneeIds)
              ? item.assigneeIds.filter((id) => validIds.has(id))
              : [],
          }))
      : [];

    return {
      eventName: typeof parsed.eventName === 'string' ? parsed.eventName : '',
      transferNote: typeof parsed.transferNote === 'string' ? parsed.transferNote : '',
      participants,
      items,
      extraFeeType: parsed.extraFeeType === 'percent' ? 'percent' : 'nominal',
      extraFeeValue: sanitizeNumber(parsed.extraFeeValue, 0),
      discountValue: sanitizeNumber(parsed.discountValue, 0),
      splitMode: parsed.splitMode === 'equal' ? 'equal' : 'proportional',
      roundingMode: ['none', '500', '1000'].includes(parsed.roundingMode) ? parsed.roundingMode : 'none',
    };
  }

  function encodeStateToBase64(data) {
    const json = JSON.stringify(data);
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    bytes.forEach((b) => {
      binary += String.fromCharCode(b);
    });
    return btoa(binary);
  }

  function decodeStateFromBase64(b64) {
    const binary = atob(b64);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json);
  }

  function loadFromHash() {
    const hash = window.location.hash || '';
    if (!hash.startsWith('#data=')) return null;
    try {
      const encoded = decodeURIComponent(hash.slice(6));
      if (!encoded) return null;
      const parsed = decodeStateFromBase64(encoded);
      if (!parsed || typeof parsed !== 'object') return null;
      return sanitizeState(parsed);
    } catch {
      return null;
    }
  }

  function loadState() {
    const fromHash = loadFromHash();
    if (fromHash) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(fromHash));
      } catch {
        // Ignore storage errors
      }
      return fromHash;
    }

    const fallback = createDefaultState();
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fallback;
      return sanitizeState(JSON.parse(raw));
    } catch {
      return fallback;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }

  function syncNewAssigneesWithParticipants() {
    const validIds = new Set(state.participants.map((p) => p.id));
    newItemAssigneeIds = new Set([...newItemAssigneeIds].filter((id) => validIds.has(id)));
  }

  function calculateSummary() {
    const participantCount = state.participants.length;
    const unassignedItems = state.items.filter((item) => item.assigneeIds.length === 0);
    const validItems = state.items.filter((item) => item.assigneeIds.length > 0);

    const personMap = new Map();
    state.participants.forEach((p) => {
      personMap.set(p.id, {
        id: p.id,
        name: p.name,
        paid: Boolean(p.paid),
        itemSubtotal: 0,
        feeShare: 0,
        discountShare: 0,
        rawTotal: 0,
        roundedTotal: 0,
        roundingDiff: 0,
      });
    });

    let validItemsSubtotal = 0;
    validItems.forEach((item) => {
      const lineTotal = item.price * item.qty;
      validItemsSubtotal += lineTotal;
      const share = lineTotal / item.assigneeIds.length;
      item.assigneeIds.forEach((pid) => {
        const entry = personMap.get(pid);
        if (entry) {
          entry.itemSubtotal += share;
        }
      });
    });

    const extraFeeAmount =
      state.extraFeeType === 'percent'
        ? (validItemsSubtotal * state.extraFeeValue) / 100
        : state.extraFeeValue;

    const discountAmount = state.discountValue;
    const rawGrandTotal = Math.max(0, validItemsSubtotal + extraFeeAmount - discountAmount);
    const discountExceedsTotal = discountAmount > validItemsSubtotal + extraFeeAmount && (validItemsSubtotal + extraFeeAmount > 0);

    const roundingStep = state.roundingMode === '500' ? 500 : state.roundingMode === '1000' ? 1000 : 0;
    const useProportional = state.splitMode === 'proportional' && validItemsSubtotal > 0;

    let roundedGrandTotal = 0;
    if (participantCount > 0) {
      personMap.forEach((entry) => {
        const weight = useProportional
          ? entry.itemSubtotal / validItemsSubtotal
          : 1 / participantCount;

        entry.feeShare = extraFeeAmount * weight;
        entry.discountShare = discountAmount * weight;
        entry.rawTotal = Math.max(0, entry.itemSubtotal + entry.feeShare - entry.discountShare);

        if (roundingStep > 0) {
          entry.roundedTotal = Math.round(entry.rawTotal / roundingStep) * roundingStep;
        } else {
          entry.roundedTotal = Math.round(entry.rawTotal);
        }
        entry.roundingDiff = entry.roundedTotal - Math.round(entry.rawTotal);
        roundedGrandTotal += entry.roundedTotal;
      });
    }

    const people = Array.from(personMap.values());
    const totalRoundingDiff = roundedGrandTotal - Math.round(rawGrandTotal);
    let paidTotal = 0;
    let unpaidTotal = 0;
    people.forEach((p) => {
      if (p.paid) {
        paidTotal += p.roundedTotal;
      } else {
        unpaidTotal += p.roundedTotal;
      }
    });

    return {
      participantCount,
      hasEnoughParticipants: participantCount >= 2,
      unassignedCount: unassignedItems.length,
      validItemsSubtotal,
      extraFeeAmount,
      discountAmount,
      discountExceedsTotal,
      rawGrandTotal,
      roundedGrandTotal,
      totalRoundingDiff,
      roundingStep,
      paidTotal,
      unpaidTotal,
      people,
    };
  }

  function renderParticipants() {
    el.participantCountBadge.textContent = `${state.participants.length} orang`;
    el.participantWarning.hidden = state.participants.length >= 2;
    el.participantEmpty.hidden = state.participants.length > 0;

    el.participantList.innerHTML = '';
    state.participants.forEach((p) => {
      const li = document.createElement('li');
      li.className = 'participant-chip';

      const nameSpan = document.createElement('span');
      nameSpan.textContent = p.name;

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'btn-icon-remove';
      removeBtn.textContent = 'Hapus';
      removeBtn.setAttribute('aria-label', `Hapus peserta ${p.name}`);
      removeBtn.addEventListener('click', () => removeParticipant(p.id));

      li.appendChild(nameSpan);
      li.appendChild(removeBtn);
      el.participantList.appendChild(li);
    });
  }

  function createAssigneeChip(participant, isChecked, onChange) {
    const label = document.createElement('label');
    label.className = `assignee-option${isChecked ? ' is-checked' : ''}`;

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = isChecked;
    checkbox.addEventListener('change', () => onChange(checkbox.checked));

    const text = document.createElement('span');
    text.textContent = participant.name;

    label.appendChild(checkbox);
    label.appendChild(text);
    return label;
  }

  function renderNewItemAssignees() {
    syncNewAssigneesWithParticipants();
    el.newItemParticipants.innerHTML = '';

    if (state.participants.length === 0) {
      const msg = document.createElement('p');
      msg.className = 'empty-text-sm';
      msg.textContent = 'Tambahkan peserta terlebih dahulu.';
      el.newItemParticipants.appendChild(msg);
      return;
    }

    state.participants.forEach((p) => {
      const chip = createAssigneeChip(p, newItemAssigneeIds.has(p.id), (checked) => {
        if (checked) {
          newItemAssigneeIds.add(p.id);
        } else {
          newItemAssigneeIds.delete(p.id);
        }
        renderNewItemAssignees();
      });
      el.newItemParticipants.appendChild(chip);
    });
  }

  function renderItems() {
    el.itemCountBadge.textContent = `${state.items.length} item`;
    el.itemEmpty.hidden = state.items.length > 0;

    const hasUnassigned = state.items.some((item) => item.assigneeIds.length === 0);
    el.unassignedItemWarning.hidden = !hasUnassigned;

    el.itemList.innerHTML = '';
    state.items.forEach((item) => {
      const isUnassigned = item.assigneeIds.length === 0;
      const li = document.createElement('li');
      li.className = `item-card${isUnassigned ? ' has-warning' : ''}`;

      const top = document.createElement('div');
      top.className = 'item-card-top';

      const info = document.createElement('div');
      const title = document.createElement('div');
      title.className = 'item-title';
      title.textContent = item.name;

      const meta = document.createElement('div');
      meta.className = 'item-meta';
      meta.textContent = `${item.qty} × ${formatRupiah(item.price)}`;

      info.appendChild(title);
      info.appendChild(meta);

      const totalRow = document.createElement('div');
      totalRow.className = 'item-total-row';

      const totalEl = document.createElement('span');
      totalEl.className = 'item-total';
      totalEl.textContent = formatRupiah(item.price * item.qty);

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn-icon-remove';
      deleteBtn.textContent = 'Hapus';
      deleteBtn.setAttribute('aria-label', `Hapus item ${item.name}`);
      deleteBtn.addEventListener('click', () => removeItem(item.id));

      totalRow.appendChild(totalEl);
      totalRow.appendChild(deleteBtn);

      top.appendChild(info);
      top.appendChild(totalRow);
      li.appendChild(top);

      // Assignee editor on item card
      const assigneesWrap = document.createElement('div');
      assigneesWrap.className = 'item-assignees-wrap';

      const assigneesHeader = document.createElement('div');
      assigneesHeader.className = 'item-assignees-label';

      const labelSpan = document.createElement('span');
      labelSpan.textContent = `Ditanggung (${item.assigneeIds.length} orang):`;

      const selectAllBtn = document.createElement('button');
      selectAllBtn.type = 'button';
      selectAllBtn.className = 'btn-link';
      selectAllBtn.textContent = 'Semua Orang';
      selectAllBtn.addEventListener('click', () => assignAllToItem(item.id));

      assigneesHeader.appendChild(labelSpan);
      if (state.participants.length > 0) {
        assigneesHeader.appendChild(selectAllBtn);
      }

      const picker = document.createElement('div');
      picker.className = 'assignee-picker';

      if (state.participants.length === 0) {
        const msg = document.createElement('p');
        msg.className = 'empty-text-sm';
        msg.textContent = 'Belum ada peserta.';
        picker.appendChild(msg);
      } else {
        const assignedSet = new Set(item.assigneeIds);
        state.participants.forEach((p) => {
          const chip = createAssigneeChip(p, assignedSet.has(p.id), (checked) => {
            toggleItemAssignee(item.id, p.id, checked);
          });
          picker.appendChild(chip);
        });
      }

      assigneesWrap.appendChild(assigneesHeader);
      assigneesWrap.appendChild(picker);

      if (isUnassigned) {
        const warn = document.createElement('p');
        warn.className = 'item-warning-text';
        warn.textContent = 'Peringatan: Belum ada peserta terpilih untuk item ini.';
        assigneesWrap.appendChild(warn);
      }

      li.appendChild(assigneesWrap);
      el.itemList.appendChild(li);
    });
  }

  function renderSummary() {
    const summary = calculateSummary();

    // Preview for % fee
    if (state.extraFeeType === 'percent' && state.extraFeeValue > 0) {
      el.extraFeePreview.textContent = `Setara dengan ${formatRupiah(summary.extraFeeAmount)} dari subtotal item valid.`;
    } else {
      el.extraFeePreview.textContent = '';
    }

    el.sumSubtotal.textContent = formatRupiah(summary.validItemsSubtotal);
    el.sumFee.textContent = formatRupiah(summary.extraFeeAmount);
    el.sumDiscount.textContent = `-${formatRupiah(summary.discountAmount)}`;
    el.sumGrandRaw.textContent = formatRupiah(summary.rawGrandTotal);

    if (summary.roundingStep > 0 && summary.participantCount > 0) {
      el.sumRoundedRow.hidden = false;
      el.sumGrandRounded.textContent = formatRupiah(summary.roundedGrandTotal);
      el.sumRoundingDiff.textContent = `Selisih ${formatSignedDiff(summary.totalRoundingDiff)}`;
    } else {
      el.sumRoundedRow.hidden = true;
    }

    el.sumPaid.textContent = formatRupiah(summary.paidTotal);
    el.sumUnpaid.textContent = formatRupiah(summary.unpaidTotal);

    // Alerts in summary
    el.summaryAlerts.innerHTML = '';
    if (!summary.hasEnoughParticipants) {
      const div = document.createElement('div');
      div.className = 'alert alert-warning';
      div.textContent = 'Minimal 2 peserta diperlukan agar pembagian tagihan valid.';
      el.summaryAlerts.appendChild(div);
    }
    if (summary.unassignedCount > 0) {
      const div = document.createElement('div');
      div.className = 'alert alert-danger';
      div.textContent = `${summary.unassignedCount} item belum memiliki peserta terpilih sehingga belum dihitung.`;
      el.summaryAlerts.appendChild(div);
    }
    if (summary.discountExceedsTotal) {
      const div = document.createElement('div');
      div.className = 'alert alert-warning';
      div.textContent = 'Diskon melebihi total tagihan, sehingga total akhir disesuaikan menjadi Rp0.';
      el.summaryAlerts.appendChild(div);
    }

    // Breakdown per person
    el.personBreakdown.innerHTML = '';
    if (summary.people.length === 0) {
      const p = document.createElement('p');
      p.className = 'empty-text';
      p.textContent = 'Tambahkan peserta dan item untuk melihat rincian.';
      el.personBreakdown.appendChild(p);
      return;
    }

    summary.people.forEach((person) => {
      const card = document.createElement('div');
      card.className = `person-card${person.paid ? ' is-paid' : ''}`;

      const header = document.createElement('div');
      header.className = 'person-card-header';

      const nameEl = document.createElement('span');
      nameEl.className = 'person-name';
      nameEl.textContent = person.name;

      const actionsEl = document.createElement('div');
      actionsEl.className = 'person-card-actions';

      const paidBtn = document.createElement('button');
      paidBtn.type = 'button';
      paidBtn.className = `btn-paid-toggle${person.paid ? ' is-paid' : ''}`;
      paidBtn.textContent = person.paid ? 'Lunas' : 'Sudah Bayar';
      paidBtn.setAttribute('aria-pressed', person.paid ? 'true' : 'false');
      paidBtn.addEventListener('click', () => toggleParticipantPaid(person.id));

      const finalEl = document.createElement('span');
      finalEl.className = 'person-final';
      finalEl.textContent = formatRupiah(person.roundedTotal);

      actionsEl.appendChild(paidBtn);
      actionsEl.appendChild(finalEl);

      header.appendChild(nameEl);
      header.appendChild(actionsEl);

      const details = document.createElement('ul');
      details.className = 'person-details';

      const addRow = (label, value) => {
        const li = document.createElement('li');
        const lSpan = document.createElement('span');
        lSpan.textContent = label;
        const vSpan = document.createElement('span');
        vSpan.textContent = value;
        li.appendChild(lSpan);
        li.appendChild(vSpan);
        details.appendChild(li);
      };

      addRow('Subtotal Item', formatRupiah(person.itemSubtotal));
      if (summary.extraFeeAmount > 0) {
        addRow('Porsi Biaya Tambahan', formatRupiah(person.feeShare));
      }
      if (summary.discountAmount > 0) {
        addRow('Porsi Diskon', `-${formatRupiah(person.discountShare)}`);
      }
      if (summary.roundingStep > 0) {
        addRow('Selisih Pembulatan', formatSignedDiff(person.roundingDiff));
      }

      card.appendChild(header);
      card.appendChild(details);
      el.personBreakdown.appendChild(card);
    });
  }

  function renderControlsFromState() {
    el.eventName.value = state.eventName;
    el.transferNote.value = state.transferNote;
    el.extraFeeType.value = state.extraFeeType;
    el.extraFeeValue.value = state.extraFeeValue > 0 ? String(state.extraFeeValue) : '';
    el.discountValue.value = state.discountValue > 0 ? String(state.discountValue) : '';
    el.splitMode.value = state.splitMode;
    el.roundingMode.value = state.roundingMode;
  }

  function renderAll() {
    renderParticipants();
    renderNewItemAssignees();
    renderItems();
    renderSummary();
  }

  // Actions
  function addParticipant(rawName) {
    const name = rawName.trim();
    if (!name) return;

    const duplicate = state.participants.some((p) => p.name.toLowerCase() === name.toLowerCase());
    if (duplicate) {
      alert(`Peserta "${name}" sudah ada di daftar.`);
      return;
    }

    const newParticipant = { id: generateId('p'), name, paid: false };
    state.participants.push(newParticipant);
    // Automatically select newly added participant in the new-item form if none were selected yet
    newItemAssigneeIds.add(newParticipant.id);

    el.participantName.value = '';
    el.participantName.focus();
    saveState();
    renderAll();
  }

  function toggleParticipantPaid(participantId) {
    const participant = state.participants.find((p) => p.id === participantId);
    if (!participant) return;
    participant.paid = !participant.paid;
    saveState();
    renderSummary();
  }

  function removeParticipant(participantId) {
    state.participants = state.participants.filter((p) => p.id !== participantId);
    state.items.forEach((item) => {
      item.assigneeIds = item.assigneeIds.filter((id) => id !== participantId);
    });
    newItemAssigneeIds.delete(participantId);
    saveState();
    renderAll();
  }

  function addItem() {
    const name = el.itemName.value.trim();
    const price = sanitizeNumber(el.itemPrice.value, -1);
    const qty = Math.round(sanitizeNumber(el.itemQty.value, 0));

    el.itemFormError.hidden = true;
    el.itemFormError.textContent = '';

    if (!name) {
      showItemFormError('Nama item tidak boleh kosong.');
      el.itemName.focus();
      return;
    }
    if (el.itemPrice.value.trim() === '' || price < 0) {
      showItemFormError('Masukkan harga satuan yang valid (minimal Rp0).');
      el.itemPrice.focus();
      return;
    }
    if (qty < 1) {
      showItemFormError('Jumlah (qty) minimal 1.');
      el.itemQty.focus();
      return;
    }
    if (state.participants.length === 0) {
      showItemFormError('Tambahkan peserta terlebih dahulu sebelum menambah item.');
      return;
    }
    if (newItemAssigneeIds.size === 0) {
      showItemFormError('Pilih minimal 1 peserta yang menanggung item ini.');
      return;
    }

    state.items.push({
      id: generateId('item'),
      name,
      price,
      qty,
      assigneeIds: Array.from(newItemAssigneeIds),
    });

    el.itemName.value = '';
    el.itemPrice.value = '';
    el.itemQty.value = '1';
    el.itemName.focus();

    saveState();
    renderAll();
  }

  function showItemFormError(message) {
    el.itemFormError.textContent = message;
    el.itemFormError.hidden = false;
  }

  function removeItem(itemId) {
    state.items = state.items.filter((item) => item.id !== itemId);
    saveState();
    renderAll();
  }

  function toggleItemAssignee(itemId, participantId, checked) {
    const item = state.items.find((it) => it.id === itemId);
    if (!item) return;

    const set = new Set(item.assigneeIds);
    if (checked) {
      set.add(participantId);
    } else {
      set.delete(participantId);
    }
    item.assigneeIds = Array.from(set);
    saveState();
    renderItems();
    renderSummary();
  }

  function assignAllToItem(itemId) {
    const item = state.items.find((it) => it.id === itemId);
    if (!item) return;
    item.assigneeIds = state.participants.map((p) => p.id);
    saveState();
    renderItems();
    renderSummary();
  }

  function buildWhatsAppSummary() {
    const summary = calculateSummary();
    const title = state.eventName.trim() ? state.eventName.trim() : 'Patungan';
    const lines = [];

    lines.push(`*SPLIT BILL: ${title}*`);
    lines.push('');
    lines.push(`Subtotal Item: ${formatRupiah(summary.validItemsSubtotal)}`);
    if (summary.extraFeeAmount > 0) {
      const feeLabel =
        state.extraFeeType === 'percent'
          ? `Biaya Tambahan (${state.extraFeeValue}%)`
          : 'Biaya Tambahan';
      lines.push(`${feeLabel}: ${formatRupiah(summary.extraFeeAmount)}`);
    }
    if (summary.discountAmount > 0) {
      lines.push(`Diskon: -${formatRupiah(summary.discountAmount)}`);
    }

    if (summary.roundingStep > 0) {
      lines.push(`Total Tagihan Asli: ${formatRupiah(summary.rawGrandTotal)}`);
      lines.push(
        `*Total Setelah Pembulatan (Rp${summary.roundingStep.toLocaleString('id-ID')}): ${formatRupiah(summary.roundedGrandTotal)}*`
      );
    } else {
      lines.push(`*Total Tagihan: ${formatRupiah(summary.rawGrandTotal)}*`);
    }

    if (summary.unassignedCount > 0) {
      lines.push(`⚠️ Catatan: ${summary.unassignedCount} item belum memiliki peserta sehingga tidak dihitung.`);
    }

    lines.push('');
    lines.push('*Rincian Per Orang:*');

    if (summary.people.length === 0) {
      lines.push('- Belum ada peserta -');
    } else {
      summary.people.forEach((p, idx) => {
        const parts = [`Item ${formatRupiah(p.itemSubtotal)}`];
        if (summary.extraFeeAmount > 0) parts.push(`Biaya +${formatRupiah(p.feeShare)}`);
        if (summary.discountAmount > 0) parts.push(`Diskon -${formatRupiah(p.discountShare)}`);
        if (summary.roundingStep > 0 && p.roundingDiff !== 0) {
          parts.push(`Bulat ${formatSignedDiff(p.roundingDiff)}`);
        }
        lines.push(`${idx + 1}. *${p.name}*: ${formatRupiah(p.roundedTotal)} (${parts.join(', ')})`);
      });
    }

    const note = state.transferNote.trim();
    if (note) {
      lines.push('');
      lines.push('*Tujuan Transfer / E-Wallet:*');
      lines.push(note);
    }

    return lines.join('\n');
  }

  async function copySummaryToClipboard() {
    if (state.participants.length < 2) {
      setCopyStatus('Tambahkan minimal 2 peserta sebelum menyalin ringkasan.', true);
      return;
    }

    const text = buildWhatsAppSummary();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        fallbackCopy(text);
      }
      setCopyStatus('Ringkasan berhasil disalin! Siap ditempel ke WhatsApp.', false);
    } catch {
      try {
        fallbackCopy(text);
        setCopyStatus('Ringkasan berhasil disalin! Siap ditempel ke WhatsApp.', false);
      } catch {
        setCopyStatus('Gagal menyalin otomatis. Coba izinkan akses clipboard browser.', true);
      }
    }
  }

  async function copyShareLinkToClipboard() {
    try {
      const encoded = encodeURIComponent(encodeStateToBase64(state));
      const baseUrl = window.location.href.split('#')[0];
      const shareUrl = `${baseUrl}#data=${encoded}`;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        fallbackCopy(shareUrl);
      }
      setCopyStatus('Link rincian berhasil disalin!', false);
    } catch {
      try {
        const encoded = encodeURIComponent(encodeStateToBase64(state));
        const baseUrl = window.location.href.split('#')[0];
        fallbackCopy(`${baseUrl}#data=${encoded}`);
        setCopyStatus('Link rincian berhasil disalin!', false);
      } catch {
        setCopyStatus('Gagal menyalin link rincian.', true);
      }
    }
  }

  function fallbackCopy(text) {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    if (!ok) throw new Error('execCommand copy failed');
  }

  let copyStatusTimer = null;
  function setCopyStatus(message, isError) {
    el.copyStatus.textContent = message;
    el.copyStatus.style.color = isError ? 'var(--danger)' : 'var(--success)';
    if (copyStatusTimer) clearTimeout(copyStatusTimer);
    copyStatusTimer = setTimeout(() => {
      el.copyStatus.textContent = '';
    }, 4000);
  }

  function resetAll() {
    const hasData =
      state.eventName.trim() ||
      state.transferNote.trim() ||
      state.participants.length > 0 ||
      state.items.length > 0 ||
      state.extraFeeValue > 0 ||
      state.discountValue > 0;

    if (hasData && !confirm('Hapus semua data patungan saat ini dan mulai sesi baru?')) {
      return;
    }

    state = createDefaultState();
    newItemAssigneeIds.clear();
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    if (window.location.hash) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }

    el.itemName.value = '';
    el.itemPrice.value = '';
    el.itemQty.value = '1';
    el.itemFormError.hidden = true;
    el.copyStatus.textContent = '';

    renderControlsFromState();
    renderAll();
  }

  // Event Listeners
  el.eventName.addEventListener('input', (e) => {
    state.eventName = e.target.value;
    saveState();
  });

  el.transferNote.addEventListener('input', (e) => {
    state.transferNote = e.target.value;
    saveState();
  });

  el.participantForm.addEventListener('submit', (e) => {
    e.preventDefault();
    addParticipant(el.participantName.value);
  });

  el.itemForm.addEventListener('submit', (e) => {
    e.preventDefault();
    addItem();
  });

  el.btnSelectAllNew.addEventListener('click', () => {
    newItemAssigneeIds = new Set(state.participants.map((p) => p.id));
    renderNewItemAssignees();
  });

  el.btnClearAllNew.addEventListener('click', () => {
    newItemAssigneeIds.clear();
    renderNewItemAssignees();
  });

  el.extraFeeType.addEventListener('change', (e) => {
    state.extraFeeType = e.target.value === 'percent' ? 'percent' : 'nominal';
    saveState();
    renderSummary();
  });

  el.extraFeeValue.addEventListener('input', (e) => {
    state.extraFeeValue = sanitizeNumber(e.target.value, 0);
    saveState();
    renderSummary();
  });

  el.discountValue.addEventListener('input', (e) => {
    state.discountValue = sanitizeNumber(e.target.value, 0);
    saveState();
    renderSummary();
  });

  el.splitMode.addEventListener('change', (e) => {
    state.splitMode = e.target.value === 'equal' ? 'equal' : 'proportional';
    saveState();
    renderSummary();
  });

  el.roundingMode.addEventListener('change', (e) => {
    state.roundingMode = ['none', '500', '1000'].includes(e.target.value) ? e.target.value : 'none';
    saveState();
    renderSummary();
  });

  el.btnCopySummary.addEventListener('click', copySummaryToClipboard);
  el.btnCopyLink.addEventListener('click', copyShareLinkToClipboard);
  el.btnResetAll.addEventListener('click', resetAll);

  window.addEventListener('hashchange', () => {
    const fromHash = loadFromHash();
    if (fromHash) {
      state = fromHash;
      newItemAssigneeIds = new Set(state.participants.map((p) => p.id));
      saveState();
      renderControlsFromState();
      renderAll();
    }
  });

  // Initial Setup
  state.participants.forEach((p) => newItemAssigneeIds.add(p.id));
  renderControlsFromState();
  renderAll();
})();
