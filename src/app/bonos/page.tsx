import Link from "next/link";
import { getBonos, fmt, fecha, num, getConfig } from "@/lib/data";
import { Shell, Avisos, Estado } from "../ui";

export const dynamic = "force-dynamic";

export default async function Bonos({ searchParams }: { searchParams: Promise<any> }) {
  const sp = await searchParams;
  const texto = String(sp.q ?? "").trim().toLowerCase();
  const estado = String(sp.estado ?? "");
  const [cfg, todos] = await Promise.all([getConfig(), getBonos()]);
  const vendedores = [...new Set(todos.map((b) => b.vendedor).filter(Boolean))].sort();
  const lista = todos.filter((b) =>
    (!estado || b.estado === estado) &&
    (!sp.vendedor || b.vendedor === sp.vendedor) &&
    (!texto || num(b.numero).includes(texto) || String(b.numero) === texto || b.titular.toLowerCase().includes(texto) || b.cedula.includes(texto) || b.telefono.includes(texto))
  );

  return (
    <Shell>
      <div className="cabecera">
        <div><h1>Bonos</h1><p className="sub">{lista.length} de {todos.length} bonos registrados</p></div>
        <div className="acciones">
          <a className="btn sec" href={`/api/exportar?tipo=bonos`}>Descargar Excel (CSV)</a>
          <Link className="btn" href="/bonos/nuevo">+ Nuevo bono</Link>
        </div>
      </div>
      <Avisos sp={searchParams} />
      <form className="card fila" method="get">
        <label>Buscar<input name="q" defaultValue={sp.q} placeholder="Número, nombre, cédula o teléfono" /></label>
        <label>Estado
          <select name="estado" defaultValue={estado}>
            <option value="">Todos</option>
            {["Pagado", "Al día", "Atrasado", "Anulado"].map((e) => <option key={e}>{e}</option>)}
          </select>
        </label>
        <label>Vendedor
          <select name="vendedor" defaultValue={sp.vendedor ?? ""}>
            <option value="">Todos</option>
            {vendedores.map((v) => <option key={v}>{v}</option>)}
          </select>
        </label>
        <div className="acciones"><button className="btn">Filtrar</button><Link className="btn sec" href="/bonos">Limpiar</Link></div>
      </form>
      <div className="card tabla">
        {lista.length === 0 ? <p className="vacio">No hay bonos con ese filtro.</p> : (
          <table>
            <thead><tr><th>N.º</th><th>Titular</th><th className="m-ocultar">Teléfono</th><th className="m-ocultar">Vendedor</th><th className="c">Cuotas</th><th className="r m-ocultar">Pagado</th><th className="r">Saldo</th><th className="m-ocultar">Último pago</th><th>Estado</th></tr></thead>
            <tbody>
              {lista.map((b) => (
                <tr key={b.id}>
                  <td><Link className="mono" href={`/bonos/${b.numero}`}>{num(b.numero)}</Link></td>
                  <td><Link href={`/bonos/${b.numero}`}>{b.titular}</Link>{b.extraviado && <> <span className="badge b-oro">Extraviado</span></>}<br /><small style={{ color: "var(--suave)" }}>{b.cedula && `C.C. ${b.cedula}`}</small></td>
                  <td className="m-ocultar">{b.telefono}</td>
                  <td className="m-ocultar">{b.vendedor}</td>
                  <td className="c">{b.cuotas}/{cfg.num_cuotas}</td>
                  <td className="r m-ocultar">{fmt(b.pagado)}</td>
                  <td className="r">{fmt(b.saldo)}</td>
                  <td className="m-ocultar">{fecha(b.ultimo_pago)}</td>
                  <td><Estado e={b.estado} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </Shell>
  );
}
