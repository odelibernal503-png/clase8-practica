# Levantar `miapp` como servicio de Windows (NSSM) — Guía completa

Guía probada de punta a punta en Windows 11 para instalar `miapp` (el servidor Express/TypeScript de la Clase 7) como servicio del sistema con NSSM, incluyendo la instalación de todas las herramientas necesarias.

**Todo se ejecuta en PowerShell abierta como Administrador** (clic derecho → "Ejecutar como administrador").

---

## Requisitos previos

- Tener Node.js instalado (`node -v` debe responder). Si no lo tienes, instálalo con:
  ```powershell
  winget install OpenJS.NodeJS
  ```
- Tener el proyecto `miapp` compilado al menos una vez (es decir, que exista `servidor.js`). Si aún no lo has creado, sigue los pasos de la Clase 7 para generarlo.

---

## 1. Instalar NSSM (Non-Sucking Service Manager)

NSSM es la herramienta estándar para convertir cualquier ejecutable en un servicio de Windows. Puedes instalarlo de dos formas:

### Opción A (recomendada): con `winget`
```powershell
winget install NSSM.NSSM
```
Esto añade NSSM al PATH automáticamente. Verifica con:
```powershell
nssm --version
```

### Opción B (manual): descarga desde la web
- Ve a https://nssm.cc/download
- Descarga la versión más reciente (por ejemplo, `nssm-2.24-101-g897c7ad.zip`)
- Extrae el contenido y copia el archivo `nssm.exe` a una carpeta que esté en tu PATH (por ejemplo, `C:\Windows\System32` o `C:\nssm` y luego agrega esa carpeta al PATH del sistema).

---

## 2. Copiar el proyecto a `C:\miapp`

El PDF original sugiere `C:\miapp` como ubicación en Windows, y hay una razón práctica para seguirla: si dejas el proyecto dentro de tu carpeta de usuario (`C:\Users\tu_usuario\...`), el servicio (que corre como `LocalSystem`) podría tener problemas de permisos. `C:\miapp` es una ruta neutral y segura.

```powershell
# Crear la carpeta destino
New-Item -ItemType Directory -Path C:\miapp -Force | Out-Null

# Copiar todo el proyecto (excluyendo node_modules y .git para ahorrar espacio)
robocopy "<ruta-de-tu-proyecto>" "C:\miapp" /E /XD node_modules .git

# Moverse a la nueva ubicación
Set-Location C:\miapp

# Instalar dependencias (esto crea node_modules limpio)
npm ci

# Compilar TypeScript a JavaScript (genera servidor.js en src/)
npm run build
```

**Verifica que `C:\miapp\src\servidor.js` existe antes de seguir.**  
Si tu proyecto usa otro nombre (por ejemplo, `index.js` o `app.js`), ajústalo en los comandos siguientes.

---

## 3. Instalar el servicio con NSSM

Ejecuta **cada comando por separado** (no los pegues todos en bloque, porque si uno falla los demás también fallarán):

```powershell
# Instalar el servicio: nombre "miapp", ejecutable node.exe, y el script como parámetro
nssm install miapp "C:\Program Files\nodejs\node.exe" "C:\miapp\src\servidor.js"

# Establecer el directorio de trabajo
nssm set miapp AppDirectory "C:\miapp"

# Redirigir la salida estándar y de errores a un archivo de log
nssm set miapp AppStdout "C:\miapp\service.log"
nssm set miapp AppStderr "C:\miapp\service.log"

# Configurar el inicio automático
nssm set miapp Start SERVICE_AUTO_START
```

**El servicio correrá con la cuenta `LocalSystem`** (la cuenta predeterminada del sistema), que tiene todos los permisos necesarios. No es necesario configurar `ObjectName` para esta guía básica.

Verifica que los parámetros se hayan guardado correctamente:
```powershell
nssm get miapp Application
nssm get miapp AppParameters
```

- `Application` debe ser `C:\Program Files\nodejs\node.exe`
- `AppParameters` debe ser `C:\miapp\src\servidor.js`

Si ves otra cosa (por ejemplo `cmd.exe` o una ruta distinta), corrígelo con:
```powershell
nssm set miapp Application "C:\Program Files\nodejs\node.exe"
nssm set miapp AppParameters "C:\miapp\src\servidor.js"
```

---

## 4. Arrancar y verificar

Antes de arrancar, asegúrate de que ningún proceso `node` esté ocupando el puerto 3000 (por ejemplo, una prueba manual anterior):

```powershell
# Buscar procesos que escuchen en el puerto 3000 y matarlos
Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue |
  ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
```

Ahora sí, arranca el servicio:
```powershell
nssm start miapp
Start-Sleep -Seconds 2
Get-Service miapp
```

Deberías ver `Status: Running`. Prueba que responde:
```powershell
Invoke-WebRequest http://localhost:3000 -UseBasicParsing | Select-Object -ExpandProperty Content
```

Debes ver el `<h1>Contenedor de libre distribucion activo...</h1>`.

**Verifica que quien responde es realmente el servicio** (y no un proceso suelto):
```powershell
# Obtener el PID del servicio
$pidServicio = (Get-CimInstance Win32_Service -Filter "Name='miapp'").ProcessId

# Obtener el PID del proceso que escucha en el puerto 3000
$pidPuerto = (Get-NetTCPConnection -LocalPort 3000).OwningProcess

# Comparar
Write-Host "PID del servicio: $pidServicio"
Write-Host "PID del puerto: $pidPuerto"
```

Ambos números deben coincidir.

---

## 5. Ejercicio del PDF: detener y confirmar que deja de responder

```powershell
# Detener el servicio
nssm stop miapp

# Intentar acceder (debe fallar con error de conexión)
Invoke-WebRequest http://localhost:3000 -UseBasicParsing
```

Esto debe fallar con un error de **conexión rechazada** (no un 404) — esa es la diferencia clave que pide observar la diapositiva: "el contenedor responde pero no encuentra la ruta" vs. "no hay nadie escuchando en ese puerto".

Vuelve a arrancarlo:
```powershell
nssm start miapp
Get-Service miapp
```

---

## Solución de problemas

| Problema | Posible causa y solución |
|----------|--------------------------|
| **`Error creating service! El servicio especificado ya existe`** | Ya hay un servicio `miapp` de un intento anterior. Elimínalo con `nssm remove miapp confirm` y reinstala desde cero. |
| **El servicio queda en estado `Paused`** | NSSM pausa el servicio si la app se cae repetidamente al inicio. Revisa el log: `Get-Content C:\miapp\service.log -Tail 40`. Causas comunes: puerto 3000 ocupado (ver Paso 4), error en el script (verifica `servidor.js`), o permisos de escritura en `C:\miapp` (poco frecuente). |
| **El log muestra `"C:\Program" no se reconoce como un comando...`** | El campo `Application` del servicio está mal registrado (probablemente apunta a `cmd.exe` con rutas sin comillas). Corrígelo como se indica en el Paso 3. |
| **El log muestra `MODULE_NOT_FOUND`** | Las dependencias no están instaladas en `C:\miapp`. Ejecuta `npm ci` y `npm run build` dentro de `C:\miapp`. |
| **El servicio no arranca y no hay logs** | Verifica que el archivo `servidor.js` exista y que `AppDirectory` sea correcto. Prueba manualmente: `& "C:\Program Files\nodejs\node.exe" "C:\miapp\src\servidor.js"`. Si falla, corrige el error y repite. |

**Nota sobre los logs:** NSSM **agrega** al log en vez de reemplazarlo, así que después de corregir un error verás líneas de fallos viejos arriba — fíjate en la **última línea**. Puedes limpiar el log con `Clear-Content C:\miapp\service.log` para empezar de cero.

---

## 6. Si quieres Desinstalar / limpiar

```powershell
nssm stop miapp
nssm remove miapp confirm
Remove-Item C:\miapp -Recurse -Force
```
