<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Type" content="text/html; charset=utf-8"/>
<title>Comprobante REC-{{ strtoupper(substr($payment->id, 0, 8)) }}</title>
<style>
  @page {
    size: letter portrait;
    margin: 0;
  }

  * {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
  }

  body {
    font-family: 'DejaVu Sans', Arial, sans-serif;
    font-size: 9px;
    color: #000000;
    background: #ffffff;
    line-height: 1.4;
    padding: 32px 40px;
  }

  .container { width: 100%; }

  /* ─── Header ─── */
  .header-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 14px;
  }

  .header-table td {
    vertical-align: top;
  }

  .clinic-title {
    font-size: 13px;
    font-weight: bold;
    color: #000000;
    text-transform: uppercase;
    letter-spacing: 0.3px;
    margin-bottom: 2px;
  }

  .clinic-sub {
    font-size: 8.5px;
    font-weight: bold;
    color: #111111;
    line-height: 1.45;
  }

  .header-right {
    text-align: right;
    font-size: 8.5px;
    line-height: 1.55;
  }

  .header-right strong {
    color: #000000;
  }

  /* ─── Center Document Title ─── */
  .doc-center {
    text-align: center;
    margin: 10px 0 14px;
  }

  .doc-main-title {
    font-size: 20px;
    font-weight: bold;
    color: #000000;
    letter-spacing: 1.5px;
    text-transform: uppercase;
  }

  .doc-subtitle {
    font-size: 8.5px;
    color: #333333;
    margin-top: 2px;
  }

  /* ─── Meta Info ─── */
  .meta-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 8px;
    font-size: 8.5px;
    line-height: 1.55;
  }

  .meta-table td {
    vertical-align: top;
  }

  /* ─── Items Grid Table ─── */
  .items-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 10px;
  }

  .items-table th {
    border: 1px solid #000000;
    padding: 6px 6px;
    font-size: 8px;
    font-weight: bold;
    text-transform: uppercase;
    text-align: center;
    vertical-align: middle;
    background: #ffffff;
    color: #000000;
  }

  .items-table td {
    border: 1px solid #000000;
    padding: 7px 6px;
    font-size: 8.5px;
    vertical-align: middle;
    color: #000000;
  }

  .center { text-align: center; }
  .right  { text-align: right; }

  .unit-sub {
    display: block;
    font-size: 6.5px;
    color: #333333;
  }

  /* ─── Totals & Literal Row ─── */
  .summary-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 14px;
  }

  .summary-table td {
    vertical-align: top;
  }

  .literal-text {
    font-size: 8.5px;
    font-weight: bold;
    text-transform: uppercase;
    padding-top: 4px;
  }

  .totals-inner {
    width: 100%;
    border-collapse: collapse;
  }

  .totals-inner td {
    padding: 2.5px 0;
    font-size: 8.5px;
  }

  .totals-lbl {
    text-align: right;
    font-weight: bold;
    padding-right: 14px;
  }

  .totals-val {
    text-align: right;
    width: 80px;
  }

  .totals-paid td {
    padding-top: 5px;
    font-size: 11px;
    font-weight: bold;
  }

  /* ─── Payment Method Footer ─── */
  .divider {
    border-top: 1px solid #000000;
    margin: 10px 0 8px;
  }

  .method-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 18px;
    font-size: 8.5px;
  }

  .method-title {
    font-weight: bold;
    text-transform: uppercase;
    margin-bottom: 3px;
  }

  .method-date {
    font-size: 7.5px;
    color: #555555;
    margin-left: 6px;
  }

  .notes-line {
    font-size: 8px;
    color: #333333;
    margin-top: 4px;
  }

  /* ─── Bottom Legal Footer ─── */
  .legal-footer {
    text-align: center;
    margin-top: 14px;
    line-height: 1.5;
  }

  .legal-footer .strong-line {
    font-size: 8.5px;
    font-weight: bold;
    color: #000000;
  }

  .legal-footer .sub-line {
    font-size: 7.5px;
    color: #444444;
  }
</style>
</head>
<body>
@php
  $itemsSum    = (float) $payment->items->sum('amount');
  $pdfSubtotal = (float) ($payment->subtotal > 0 ? $payment->subtotal : ($itemsSum > 0 ? $itemsSum : $payment->amount));
  $pdfDiscount = (float) ($payment->discount_amount > 0 ? $payment->discount_amount : max(0, round($pdfSubtotal - (float) $payment->amount, 2)));
  $pdfTotal    = (float) $payment->amount;
  $currencySym  = 'Bs';
  $currencyWord = 'BOLIVIANOS';

  $patientName = $payment->patient
      ? trim($payment->patient->first_name . ' ' . $payment->patient->last_name)
      : ($payment->customer_name ?: 'Cliente Mostrador');
  $patientCi   = $payment->patient?->national_id ?? $payment->customer_ci;

  $cashierName = $payment->receiver
      ? trim($payment->receiver->first_name . ' ' . $payment->receiver->last_name)
      : 'Administrador';

  $methodText = match($payment->payment_method) {
      'cash'     => 'Efectivo',
      'card'     => 'Tarjeta',
      'transfer' => 'Transferencia / QR',
      'check'    => 'Cheque',
      default    => ucfirst($payment->payment_method ?? 'Efectivo'),
  };

  $payDate = \Carbon\Carbon::parse($payment->payment_date ?? $payment->created_at);
  $createdAt = \Carbon\Carbon::parse($payment->created_at);
  $receiptCode = 'PAGO-' . $payDate->format('Ymd') . '-' . strtoupper(substr(str_replace('-', '', $payment->id), 0, 4));

  // Helper: number to Spanish words (0 - 999,999)
  $numToWords = function (int $n) use (&$numToWords): string {
      $units = ['', 'UN', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE',
                'DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISÉIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE',
                'VEINTE', 'VEINTIUNO', 'VEINTIDÓS', 'VEINTITRÉS', 'VEINTICUATRO', 'VEINTICINCO', 'VEINTISÉIS', 'VEINTISIETE', 'VEINTIOCHO', 'VEINTINUEVE'];
      $tens  = ['', '', '', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
      $hundreds = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];

      if ($n === 0) return 'CERO';
      if ($n === 100) return 'CIEN';
      if ($n < 30) return $units[$n];
      if ($n < 100) {
          $t = intdiv($n, 10);
          $u = $n % 10;
          return $tens[$t] . ($u > 0 ? ' Y ' . $units[$u] : '');
      }
      if ($n < 1000) {
          $h = intdiv($n, 100);
          $r = $n % 100;
          return $hundreds[$h] . ($r > 0 ? ' ' . $numToWords($r) : '');
      }
      if ($n < 1000000) {
          $th = intdiv($n, 1000);
          $r  = $n % 1000;
          $thStr = $th === 1 ? 'MIL' : $numToWords($th) . ' MIL';
          return $thStr . ($r > 0 ? ' ' . $numToWords($r) : '');
      }
      return (string) $n;
  };

  $intPart  = (int) floor($pdfTotal);
  $decPart  = str_pad((string) round(($pdfTotal - $intPart) * 100), 2, '0', STR_PAD_LEFT);
  $literalTotal = $numToWords($intPart) . ' ' . $decPart . '/100 ' . $currencyWord;
@endphp

<div class="container">

  {{-- ── 1. ENCABEZADO ── --}}
  <table class="header-table">
    <tr>
      <td style="width: 66%;">
        <div class="clinic-title">{{ $tenant->name }}</div>
        <div class="clinic-sub">
          @if($tenant->address){{ $tenant->address }}<br>@endif
          @if($tenant->phone){{ $tenant->phone }}<br>@endif
          @php
            $countryLbl = in_array(strtoupper((string) ($tenant->country ?? '')), ['', 'MX', 'BO']) ? 'BOLIVIA' : strtoupper($tenant->country);
          @endphp
          {{ strtoupper(trim(($tenant->city ?? '') . ($tenant->city ? ' - ' : '') . $countryLbl)) }}
        </div>
      </td>
      <td style="width: 34%;" class="header-right">
        <div><strong>RECIBO N°:</strong> {{ $receiptCode }}</div>
        <div><strong>FECHA:</strong> {{ $payDate->format('d/m/Y') }}</div>
        @if($tenant->email)
          <div><strong>EMAIL:</strong> {{ $tenant->email }}</div>
        @endif
      </td>
    </tr>
  </table>

  {{-- ── 2. TÍTULO CENTRAL ── --}}
  <div class="doc-center">
    <div class="doc-main-title">COMPROBANTE</div>
    <div class="doc-subtitle">(Comprobante interno de pago — no válido como factura)</div>
  </div>

  {{-- ── 3. METADATOS ── --}}
  <table class="meta-table">
    <tr>
      <td style="width: 58%;">
        <div><strong>Página 1 de 1</strong></div>
        <div><strong>Fecha:</strong> {{ $createdAt->format('d/m/Y h:i a') }}</div>
        <div>
          <strong>Paciente:</strong> {{ strtoupper($patientName) }}
          @if($patientCi) · <strong>CI:</strong> {{ $patientCi }}@endif
        </div>
      </td>
      <td style="width: 42%;">
        <div>&nbsp;</div>
        <div><strong>Atención:</strong> Servicios Clínicos</div>
        <div><strong>Cajero:</strong> {{ $cashierName }}</div>
      </td>
    </tr>
  </table>

  {{-- ── 4. TABLA DE ÍTEMS ── --}}
  <table class="items-table">
    <thead>
      <tr>
        <th style="width: 13%;">CÓDIGO<br>SERVICIO</th>
        <th style="width: 9%;">CANTIDAD</th>
        <th style="width: 13%;">UNIDAD DE<br>MEDIDA</th>
        <th style="width: 33%;">DESCRIPCIÓN</th>
        <th style="width: 11%;">PRECIO<br>UNITARIO</th>
        <th style="width: 10%;">DESCUENTO</th>
        <th style="width: 11%;">SUBTOTAL</th>
      </tr>
    </thead>
    <tbody>
      @forelse($payment->items as $idx => $item)
        @php
          $qty = $item->quantity ?: 1;
          $unitPrice = $item->unit_price > 0 ? $item->unit_price : ($item->amount / max($qty, 1));
          $code = str_pad((string) ($idx + 1), 6, '0', STR_PAD_LEFT);
        @endphp
        <tr>
          <td class="center">{{ $code }}</td>
          <td class="center">{{ (float)$qty == (int)$qty ? (int)$qty : number_format($qty, 2) }}</td>
          <td class="center">UNIDAD<span class="unit-sub">(SERVICIOS)</span></td>
          <td>{{ strtoupper($item->description) }}</td>
          <td class="right">{{ number_format($unitPrice, 2) }}</td>
          <td class="right">0.00</td>
          <td class="right">{{ number_format($item->amount, 2) }}</td>
        </tr>
      @empty
        <tr>
          <td class="center">000001</td>
          <td class="center">1</td>
          <td class="center">UNIDAD<span class="unit-sub">(SERVICIOS)</span></td>
          <td>{{ strtoupper($payment->notes ?: 'SERVICIOS MÉDICOS Y DE SALUD') }}</td>
          <td class="right">{{ number_format($pdfSubtotal, 2) }}</td>
          <td class="right">0.00</td>
          <td class="right">{{ number_format($pdfSubtotal, 2) }}</td>
        </tr>
      @endforelse
    </tbody>
  </table>

  {{-- ── 5. LITERAL Y TOTALES ── --}}
  <table class="summary-table">
    <tr>
      <td style="width: 58%; padding-right: 12px;">
        <div class="literal-text">SON : {{ $literalTotal }}</div>
        @if($payment->notes)
          <div class="notes-line"><strong>Observaciones:</strong> {{ $payment->notes }}</div>
        @endif
      </td>
      <td style="width: 42%;">
        <table class="totals-inner">
          <tr>
            <td class="totals-lbl">SUB TOTAL {{ $currencySym }}:</td>
            <td class="totals-val">{{ number_format($pdfSubtotal, 2) }}</td>
          </tr>
          <tr>
            <td class="totals-lbl">DESCUENTO {{ $currencySym }}:</td>
            <td class="totals-val">{{ number_format($pdfDiscount, 2) }}</td>
          </tr>
          <tr>
            <td class="totals-lbl">TOTAL {{ $currencySym }}:</td>
            <td class="totals-val">{{ number_format($pdfTotal, 2) }}</td>
          </tr>
          <tr class="totals-paid">
            <td class="totals-lbl">MONTO PAGADO {{ $currencySym }}:</td>
            <td class="totals-val">{{ number_format($pdfTotal, 2) }}</td>
          </tr>
        </table>
      </td>
    </tr>
  </table>

  {{-- ── 6. FORMA DE PAGO ── --}}
  <div class="divider"></div>
  <table class="method-table">
    <tr>
      <td style="width: 70%;">
        <div class="method-title">FORMA DE PAGO</div>
        <div>
          {{ $methodText }}
          <span class="method-date">{{ $createdAt->format('d/m/Y H:i') }}</span>
        </div>
      </td>
      <td style="width: 30%; text-align: right; vertical-align: bottom; font-weight: bold;">
        {{ $currencySym }} {{ number_format($pdfTotal, 2) }}
      </td>
    </tr>
  </table>

  {{-- ── 7. PIE LEGAL ── --}}
  <div class="legal-footer">
    <div class="strong-line">Este documento es un comprobante interno de pago.</div>
    <div class="sub-line">No constituye factura ni documento fiscal válido. Gracias por su preferencia.</div>
  </div>

</div>
</body>
</html>
