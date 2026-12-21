// Logika bersama landing page & dashboard. Ubah rumus cukup di sini.

const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwBh-K_qneLNmjiqu13643WYKGKWOC0BfSuPcyRfGafO7gVtJXDOHsQ9lUZ7OpdNZ8/exec';

const BULAN_ID = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];

const getNamaBulanSekarang = () => BULAN_ID[new Date().getMonth()];

const parseNumber = (val) => {
    if (!val) return 0; if (typeof val === 'number') return val;
    return Number(String(val).replace(/[^0-9,-]+/g, "").replace(",", ".")) || 0;
};

function getRowMeta(kodeRekening) {
    let bgClass = "bg-white"; // Default: Belanja (detail)
    let fontClass = "font-normal";
    let alignUraian = "pl-2";
    let isDetail = true;

    if (kodeRekening === "5.03") {
        bgClass = "bg-orange-100"; fontClass = "font-bold"; isDetail = false;
    } else if (kodeRekening.startsWith("5.03.0.00")) {
        bgClass = "bg-gray-200"; fontClass = "font-bold"; alignUraian = "pl-4"; isDetail = false;
    } else if (kodeRekening.length === 7) { // 5.03.01 (Program)
        bgClass = "bg-indigo-100"; fontClass = "font-bold"; alignUraian = "pl-4"; isDetail = false;
    } else if (kodeRekening.length === 12) { // 5.03.01.1.01 (Kegiatan)
        bgClass = "bg-cyan-100"; fontClass = "font-semibold"; alignUraian = "pl-6"; isDetail = false;
    } else if (kodeRekening.length >= 16 && kodeRekening.startsWith("5.03")) { // Sub Kegiatan
        bgClass = "bg-[#e5f5e0]"; fontClass = "font-semibold"; alignUraian = "pl-8"; isDetail = false;
    } else if (kodeRekening.startsWith("5.1.")) { // Rekening Belanja
        alignUraian = "pl-10";
    }
    return { bgClass, fontClass, alignUraian, isDetail };
}

const PA_SUBKEGIATAN = '5.03.01.1.02.0001';

const KPA2_EXCEPTION_SUBKEGIATAN = '5.03.02.1.01.0008';

const KPA2_KEGIATAN = ['5.03.02.1.02', '5.03.02.1.04'];

const UNIT_BKD_INDUK = '5.03.0.00.0.00.01.0000';

const UNIT_UPTD = '5.03.0.00.0.00.01.0002';

const BIDANG_LIST = ['Sekretariat', 'PPI ASN', 'Mutasi ASN', 'Pengembangan ASN', 'Pembinaan ASN', 'UPTD'];

function classifyBidang(currentUnit, currentKegiatan, currentSubKegiatan) {
    if (currentUnit === 'UPTD') return 'UPTD';
    if (currentUnit !== 'BKD') return null;
    if (currentKegiatan.startsWith('5.03.01')) return 'Sekretariat'; // PA + PPTK1 + PPTK2, semua di Program 5.03.01
    if (currentSubKegiatan === KPA2_EXCEPTION_SUBKEGIATAN) return 'Pembinaan ASN'; // pengecualian: 5.03.02.1.01.0008
    if (currentKegiatan === '5.03.02.1.01') return 'PPI ASN';
    if (currentKegiatan === '5.03.02.1.03') return 'Pengembangan ASN';
    if (currentKegiatan === '5.03.02.1.02') return 'Mutasi ASN';
    if (currentKegiatan === '5.03.02.1.04') return 'Pembinaan ASN';
    return null;
}

function computeBidangTotals(dataArray) {
    let currentUnit = null, currentKegiatan = '', currentSubKegiatan = '';
    const totals = {};
    BIDANG_LIST.forEach(b => totals[b] = { pagu: 0, realisasi: 0 });

    for (let i = 3; i < dataArray.length; i++) {
        const row = dataArray[i];
        const kode = row[0] ? String(row[0]).trim() : '';

        if (kode === UNIT_BKD_INDUK) { currentUnit = 'BKD'; continue; }
        if (kode === UNIT_UPTD) { currentUnit = 'UPTD'; continue; }
        if (kode.length === 12) { currentKegiatan = kode; continue; }
        if (kode.length >= 16 && kode.startsWith('5.03')) { currentSubKegiatan = kode; continue; }
        if (!getRowMeta(kode).isDetail) continue;

        const bidang = classifyBidang(currentUnit, currentKegiatan, currentSubKegiatan);
        if (!bidang) continue;

        totals[bidang].pagu += parseNumber(row[2]);
        totals[bidang].realisasi += parseNumber(row[3]);
    }
    return totals;
}

const progNum = v => {
    if (typeof v === 'number') return v;
    let s = String(v).trim().replace(/[^0-9,.\-]/g, '');
    if (!s) return 0;
    s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    return Number(s) || 0;
};

const progStr = v => (v === null || v === undefined) ? '' : String(v).trim();

const progPct = (a, b) => b > 0 ? (a / b * 100) : 0;

const progSum = rows => rows.reduce((s, r) => {
    s.pagu += r.pagu; s.serap += r.serap; s.silpa += r.silpa; s.tdd += r.tdd; s.ts += r.ts; s.sk += r.sk; return s;
}, { pagu: 0, serap: 0, silpa: 0, tdd: 0, ts: 0, sk: 0 });

function parsePrognosis(raw) {
    const rows = []; let header = null;
    let jenis = '', program = '', kegiatan = '', sub = '';
    for (const r of raw) {
        const [, b, c, d, e, f] = r.slice(0, 6).map(progStr);
        const vals = {
            pagu: progNum(r[6]), serap: progNum(r[7]), silpa: progNum(r[9]),
            tdd: progNum(r[11]), ts: progNum(r[13]), sk: progNum(r[15]),
            ket: [r[12], r[14], r[16]].map(progStr).filter(Boolean).join(' • ')
        };
        if (b === 'TOTAL') break;                                   // sesudahnya hanya tabel cek manual
        if (b.startsWith('BADAN KEPEGAWAIAN')) { header = vals; continue; } // total resmi sheet
        if (b) { if (/^[A-Z ]{6,}$/.test(b) && b !== 'URAIAN') jenis = b; continue; }
        if (c) { program = c; kegiatan = sub = ''; continue; }
        if (d === '-') { sub = e; continue; }
        if (d) { kegiatan = d; sub = ''; continue; }
        if (e === '*' && f) rows.push({ jenis, program, kegiatan, sub, uraian: f, ...vals });
    }
    return { rows, header };
}
