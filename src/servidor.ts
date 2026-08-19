import express, { type Request, type Response } from "express";

const app = express();
const PORT = 3000;

app.use(express.json());

app.get("/", (req: Request, res: Response) => {
  res.send(`<h1>Mi Primer contenedor de libre distribucion Activo</h1>`);
});

// Ruta 1: Saludo personalizado
app.get("/saludo", (req: Request, res: Response) => {
    const nombre = (req.query.nombre as string) ?? "desconocido";
    res.send(`<h1>Hola, ${nombre} Bienvenido</h1>`);
});

//http://localhost:3000/saludo?nombre=rebeca

//Ruta 2: /info – información calculada al momento
app.get("/info", (req: Request, res: Response) => {
  res.json({
    fechaServidor: new Date().toISOString(),
    userAgent: req.headers["user-agent"],
  });
});

//http://localhost:3000/info

//Ruta 3: /cotizacion – cálculo con validación
app.get("/cotizacion", (req: Request, res: Response) => {
  const monto = parseFloat((req.query.monto as string) ?? "0");
  if (isNaN(monto) || monto < 0) {
    res.status(400).json({ error: "monto invalido" });
    return;
  }
  const totalConIva = monto * 1.13;
  res.json({
    montoOriginal: monto,
    iva: monto * 0.13,
    total: totalConIva
  });
});

// http://localhost:3000/cotizacion?monto=12.5


// Ruta 4: /factorial - Cálculo de factorial con validación
app.get("/factorial", (req: Request, res: Response) => {
  const n = parseInt(req.query.n as string);
  if (isNaN(n) || n < 0) {
    res.status(400).json({ error: "numero invalido" });
    return;
  }
  let resultado = 1;
  for (let i = 2; i <= n; i++) {
    resultado *= i;
  }
  res.json({
    numero: n,
    factorial: resultado
  });
});

//http://localhost:3000/factorial?n=5

// Reto Adicional: Ruta /saludo con método POST leyendo el body en JSON
app.post("/saludo", (req: Request, res: Response) => {
  const nombre = req.body.nombre ?? "desconocido";
  res.send(`<h1>Hola, ${nombre} Bienvenido</h1>`);
});
// POST http://localhost:3000/saludo
// Body (JSON): { "nombre": "Rebeca" }

app.listen(PORT, () => {
    console.log("Estoy corriendo en el Puerto " + PORT)
})