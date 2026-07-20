/* =============================================
   ClearanceIQ — Data Logic
   Data is embedded via data.js (no fetch needed)
   ============================================= */

Chart.defaults.color = '#94A3B8';
Chart.defaults.borderColor = '#1F2D45';
Chart.defaults.font.family = "'Inter', system-ui, sans-serif";

const BLUE  = '#3B82F6';
const GREEN = '#10B981';
const AMBER = '#F59E0B';

// ─── Count-up animation ───────────────────
function countUp(el, target, duration = 1200, suffix = '') {
  const start = performance.now();
  function step(now) {
    const progress = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.round(eased * target).toLocaleString() + suffix;
    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

// ─── Main render ─────────────────────────
function renderDashboard(rows) {
  const yearCounts  = {};
  const specialties = {};
  const companies   = {};
  const pathways    = { '510(k)': 0, 'De Novo': 0, 'PMA': 0 };
  let radiologyCount = 0;

  rows.forEach(row => {
    // Year from date field (format: MM/DD/YYYY)
    const parts = (row.d || '').split('/');
    if (parts.length === 3) {
      const year = parseInt(parts[2], 10);
      if (!isNaN(year)) yearCounts[year] = (yearCounts[year] || 0) + 1;
    }

    // Specialty
    const spec = row.p || 'Unknown';
    specialties[spec] = (specialties[spec] || 0) + 1;
    if (spec === 'Radiology') radiologyCount++;

    // Company
    if (row.c) companies[row.c] = (companies[row.c] || 0) + 1;

    // Pathway
    const sub = row.s || '';
    if (sub.startsWith('K'))     pathways['510(k)']++;
    else if (sub.startsWith('DEN')) pathways['De Novo']++;
    else if (sub.startsWith('P'))   pathways['PMA']++;
  });

  const total        = rows.length;
  const pct510k      = Math.round(pathways['510(k)'] / total * 100);
  const pctRadiology = Math.round(radiologyCount / total * 100);
  const count2025    = yearCounts[2025] || 0;
  const totalPathways = Object.values(pathways).reduce((a,b) => a+b, 0);

  // Show dashboard
  document.getElementById('loading').style.display = 'none';
  document.getElementById('dashboard').style.display = 'block';

  // Count-ups
  countUp(document.getElementById('heroNumber'), total, 1400);
  countUp(document.getElementById('kpiTotal'),   total, 1200);
  countUp(document.getElementById('kpi2025'),    count2025, 1200);
  countUp(document.getElementById('kpiPathway'), pct510k, 1200, '%');
  countUp(document.getElementById('kpiRadiology'), pctRadiology, 1200, '%');

  // Insights
  const growth = Math.round(((yearCounts[2025] - yearCounts[2024]) / yearCounts[2024]) * 100);
  document.getElementById('insightsGrid').innerHTML = `
    <div class="insight-card">
      <strong>Explosive growth</strong>
      AI device clearances grew ${growth}% from 2024 to 2025,
      with 2025 setting an all-time record of ${count2025.toLocaleString()} clearances.
      The field barely existed before 2018.
    </div>
    <div class="insight-card">
      <strong>510(k) dominates</strong>
      ${pct510k}% of all AI devices cleared through the 510(k) pathway.
      Only ${pathways['De Novo']} went through De Novo and ${pathways['PMA']} through PMA.
    </div>
    <div class="insight-card">
      <strong>Radiology owns the space</strong>
      ${pctRadiology}% of all FDA-cleared AI devices are radiology tools.
      Every other specialty is a distant second.
    </div>
  `;

  // Pathway summary
  document.getElementById('pathwaySummary').innerHTML =
    ['510(k)', 'De Novo', 'PMA'].map(name => `
      <div class="pathway-item">
        <div class="pw-name">${name}</div>
        <div class="pw-count">${pathways[name].toLocaleString()}</div>
        <div class="pw-pct">${Math.round(pathways[name] / totalPathways * 100)}% of total</div>
      </div>
    `).join('');

  // Chart 1: Year trend (2015+)
  const filteredYears = Object.keys(yearCounts)
    .map(Number).filter(y => y >= 2015).sort((a,b) => a-b);

  new Chart(document.getElementById('yearChart'), {
    type: 'line',
    data: {
      labels: filteredYears.map(y => y === 2026 ? '2026*' : String(y)),
      datasets: [{
        label: 'Clearances',
        data: filteredYears.map(y => yearCounts[y]),
        borderColor: BLUE,
        backgroundColor: 'rgba(59,130,246,0.08)',
        borderWidth: 2.5,
        pointBackgroundColor: BLUE,
        pointRadius: 4,
        pointHoverRadius: 6,
        fill: true,
        tension: 0.35
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#111827', borderColor: '#1F2D45', borderWidth: 1, padding: 12,
          callbacks: { label: ctx => ` ${ctx.parsed.y} clearances` }
        }
      },
      scales: {
        x: { grid: { color: '#1F2D45' } },
        y: { grid: { color: '#1F2D45' }, beginAtZero: true }
      }
    }
  });

  // Chart 2: Pathways doughnut
  new Chart(document.getElementById('pathwayChart'), {
    type: 'doughnut',
    data: {
      labels: ['510(k)', 'De Novo', 'PMA'],
      datasets: [{
        data: [pathways['510(k)'], pathways['De Novo'], pathways['PMA']],
        backgroundColor: [BLUE, GREEN, AMBER],
        borderColor: '#111827', borderWidth: 3, hoverOffset: 6
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false, cutout: '65%',
      plugins: {
        legend: { position: 'bottom', labels: { padding: 16, boxWidth: 12 } },
        tooltip: {
          backgroundColor: '#111827', borderColor: '#1F2D45', borderWidth: 1, padding: 12,
          callbacks: { label: ctx => ` ${ctx.label}: ${ctx.parsed.toLocaleString()} (${Math.round(ctx.parsed/totalPathways*100)}%)` }
        }
      }
    }
  });

  // Chart 3: Specialties
  const sortedSpecs = Object.entries(specialties)
    .filter(([k]) => k !== 'Unknown').sort((a,b) => b[1]-a[1]);

  new Chart(document.getElementById('specialtyChart'), {
    type: 'bar',
    data: {
      labels: sortedSpecs.map(s => s[0]),
      datasets: [{
        label: 'Clearances',
        data: sortedSpecs.map(s => s[1]),
        backgroundColor: sortedSpecs.map((_, i) => i === 0 ? BLUE : 'rgba(59,130,246,0.35)'),
        borderRadius: 4
      }]
    },
    options: {
      indexAxis: 'y', responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { backgroundColor: '#111827', borderColor: '#1F2D45', borderWidth: 1, padding: 12 } },
      scales: {
        x: { grid: { color: '#1F2D45' } },
        y: { grid: { display: false } }
      }
    }
  });

  // Chart 4: Top companies
  const shortName = name => name
    .replace(/, Inc\./g, '').replace(/, Ltd\./g, '').replace(/, LLC/g, '')
    .replace(' Corporation', '').replace(' Medical Systems', '').trim();

  const topCos = Object.entries(companies).sort((a,b) => b[1]-a[1]).slice(0,10).reverse();

  new Chart(document.getElementById('companyChart'), {
    type: 'bar',
    data: {
      labels: topCos.map(c => shortName(c[0])),
      datasets: [{
        label: 'FDA AI Clearances',
        data: topCos.map(c => c[1]),
        backgroundColor: topCos.map((_, i) => i === topCos.length-1 ? BLUE : 'rgba(59,130,246,0.35)'),
        borderRadius: 4
      }]
    },
    options: {
      indexAxis: 'y', responsive: true, maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#111827', borderColor: '#1F2D45', borderWidth: 1, padding: 12,
          callbacks: {
            title: ctx => topCos[ctx[0].dataIndex][0],
            label: ctx => ` ${ctx.parsed.x} clearances`
          }
        }
      },
      scales: {
        x: { grid: { color: '#1F2D45' } },
        y: { grid: { display: false } }
      }
    }
  });
}

// ─── Kick off ────────────────────────────
renderDashboard(FDA_DATA);
