// The full SGP4 model for low orbits (Spacetrack Report No. 3, WGS72), used only
// to measure how far the page's simpler maths is out. Not for orbits slower than
// 225 minutes. Checked in run.mjs against the test case the report publishes.
const KE = 0.0743669161, K2 = 5.41308e-4, K4 = 0.62098875e-6, E6A = 1e-6, QOMS2T = 1.88027916e-9, S = 1.01222928, XJ3 = -0.253881e-5, XKMPER = 6378.135, TAU = Math.PI * 2;
export function sgp4({ n, e: eo, i: xincl, node: xnodeo, peri: omegao, mean: xmo, bstar }, tsince) {
  const xno = n * TAU / 1440; const a1 = (KE / xno) ** (2 / 3); const cosio = Math.cos(xincl); const theta2 = cosio * cosio; const x3thm1 = 3 * theta2 - 1; const eosq = eo * eo; const betao2 = 1 - eosq; const betao = Math.sqrt(betao2);
  const del1 = 1.5 * K2 * x3thm1 / (a1 * a1 * betao * betao2); const ao = a1 * (1 - del1 * (0.5 * (2 / 3) + del1 * (1 + 134 / 81 * del1))); const delo = 1.5 * K2 * x3thm1 / (ao * ao * betao * betao2);
  const xnodp = xno / (1 + delo); const aodp = ao / (1 - delo); const simple = aodp * (1 - eo) < 220 / XKMPER + 1;
  let s4 = S, qoms24 = QOMS2T; const perige = (aodp * (1 - eo) - 1) * XKMPER;
  if (perige < 156) { s4 = perige <= 98 ? 20 : perige - 78; qoms24 = ((120 - s4) / XKMPER) ** 4; s4 = s4 / XKMPER + 1; }
  const pinvsq = 1 / (aodp * aodp * betao2 * betao2); const tsi = 1 / (aodp - s4); const eta = aodp * eo * tsi; const etasq = eta * eta; const eeta = eo * eta; const psisq = Math.abs(1 - etasq); const coef = qoms24 * tsi ** 4; const coef1 = coef / psisq ** 3.5;
  const c2 = coef1 * xnodp * (aodp * (1 + 1.5 * etasq + eeta * (4 + etasq)) + 0.75 * K2 * tsi / psisq * x3thm1 * (8 + 3 * etasq * (8 + etasq))); const c1 = bstar * c2; const sinio = Math.sin(xincl); const a3ovk2 = -XJ3 / K2; const c3 = eo > 1e-4 ? coef * tsi * a3ovk2 * xnodp * sinio / eo : 0;
  const x1mth2 = 1 - theta2; const c4 = 2 * xnodp * coef1 * aodp * betao2 * (eta * (2 + 0.5 * etasq) + eo * (0.5 + 2 * etasq) - 2 * K2 * tsi / (aodp * psisq) * (-3 * x3thm1 * (1 - 2 * eeta + etasq * (1.5 - 0.5 * eeta)) + 0.75 * x1mth2 * (2 * etasq - eeta * (1 + etasq)) * Math.cos(2 * omegao)));
  const c5 = 2 * coef1 * aodp * betao2 * (1 + 2.75 * (etasq + eeta) + eeta * etasq); const theta4 = theta2 * theta2; const temp1 = 3 * K2 * pinvsq * xnodp; const temp2 = temp1 * K2 * pinvsq; const temp3 = 1.25 * K4 * pinvsq * pinvsq * xnodp;
  const xmdot = xnodp + 0.5 * temp1 * betao * x3thm1 + 0.0625 * temp2 * betao * (13 - 78 * theta2 + 137 * theta4); const x1m5th = 1 - 5 * theta2; const omgdot = -0.5 * temp1 * x1m5th + 0.0625 * temp2 * (7 - 114 * theta2 + 395 * theta4) + temp3 * (3 - 36 * theta2 + 49 * theta4);
  const xhdot1 = -temp1 * cosio; const xnodot = xhdot1 + (0.5 * temp2 * (4 - 19 * theta2) + 2 * temp3 * (3 - 7 * theta2)) * cosio; const omgcof = bstar * c3 * Math.cos(omegao); const xmcof = eo > 1e-4 ? -(2 / 3) * coef * bstar / eeta : 0; const xnodcf = 3.5 * betao2 * xhdot1 * c1; const t2cof = 1.5 * c1;
  const xlcof = 0.125 * a3ovk2 * sinio * (3 + 5 * cosio) / (1 + cosio); const aycof = 0.25 * a3ovk2 * sinio; const delmo = (1 + eta * Math.cos(xmo)) ** 3; const sinmo = Math.sin(xmo); const x7thm1 = 7 * theta2 - 1;
  const xmdf = xmo + xmdot * tsince; const omgadf = omegao + omgdot * tsince; const xnoddf = xnodeo + xnodot * tsince; let omega = omgadf, xmp = xmdf; const tsq = tsince * tsince; const xnode = xnoddf + xnodcf * tsq; let tempa = 1 - c1 * tsince, tempe = bstar * c4 * tsince, templ = t2cof * tsq;
  if (!simple) {
    const c1sq = c1 * c1; const d2 = 4 * aodp * tsi * c1sq; const temp = d2 * tsi * c1 / 3; const d3 = (17 * aodp + s4) * temp; const d4 = 0.5 * temp * aodp * tsi * (221 * aodp + 31 * s4) * c1; const t3cof = d2 + 2 * c1sq; const t4cof = 0.25 * (3 * d3 + c1 * (12 * d2 + 10 * c1sq)); const t5cof = 0.2 * (3 * d4 + 12 * c1 * d3 + 6 * d2 * d2 + 15 * c1sq * (2 * d2 + c1sq));
    const delomg = omgcof * tsince; const delm = xmcof * ((1 + eta * Math.cos(xmdf)) ** 3 - delmo); const t = delomg + delm; xmp = xmdf + t; omega = omgadf - t; const tcube = tsq * tsince; const tfour = tsince * tcube; tempa -= d2 * tsq + d3 * tcube + d4 * tfour; tempe += bstar * c5 * (Math.sin(xmp) - sinmo); templ += t3cof * tcube + tfour * (t4cof + tsince * t5cof);
  }
  const a = aodp * tempa * tempa; const e = Math.max(eo - tempe, E6A); const xl = xmp + omega + xnode + xnodp * templ; const beta = Math.sqrt(1 - e * e); const axn = e * Math.cos(omega); let temp = 1 / (a * beta * beta); const xll = temp * xlcof * axn; const aynl = temp * aycof; const xlt = xl + xll; const ayn = e * Math.sin(omega) + aynl;
  const capu = (((xlt - xnode) % TAU) + TAU) % TAU; let epw = capu, sinepw, cosepw;
  for (let k = 0; k < 10; k += 1) { sinepw = Math.sin(epw); cosepw = Math.cos(epw); const next = (capu - ayn * cosepw + axn * sinepw - epw) / (1 - axn * cosepw - ayn * sinepw) + epw; const done = Math.abs(next - epw) < 1e-12; epw = next; if (done) break; }
  const ecose = axn * cosepw + ayn * sinepw; const esine = axn * sinepw - ayn * cosepw; const elsq = axn * axn + ayn * ayn; temp = 1 - elsq; const pl = a * temp; const r = a * (1 - ecose); const betal = Math.sqrt(temp); const t3 = 1 / (1 + betal); const cosu = a / r * (cosepw - axn + ayn * esine * t3); const sinu = a / r * (sinepw - ayn - axn * esine * t3); const u = Math.atan2(sinu, cosu);
  const sin2u = 2 * sinu * cosu; const cos2u = 2 * cosu * cosu - 1; const p1 = K2 / pl; const p2 = p1 / pl; const rk = r * (1 - 1.5 * p2 * betal * x3thm1) + 0.5 * p1 * x1mth2 * cos2u; const uk = u - 0.25 * p2 * x7thm1 * sin2u; const xnodek = xnode + 1.5 * p2 * cosio * sin2u; const xinck = xincl + 1.5 * p2 * cosio * sinio * cos2u;
  const su = Math.sin(uk), cu = Math.cos(uk), si = Math.sin(xinck), ci = Math.cos(xinck), sn = Math.sin(xnodek), cn = Math.cos(xnodek);
  return [rk * (-sn * ci * su + cn * cu) * XKMPER, rk * (cn * ci * su + sn * cu) * XKMPER, rk * si * su * XKMPER];
}
