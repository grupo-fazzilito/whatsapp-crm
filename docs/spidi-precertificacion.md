# Precertificación SPIDI (Mispidi) — Whasalia

**Fecha:** 2026-12-12  
**Rama:** `fix/mispidi-sim`  
**Base documental de SPIDI:** índice versión `cc09680e7e0d4227` (generado 2026-12-03)  
**Entorno usado:** simulador `https://sim.mispidi.com`, cuenta `acc_9071f0acfcb24c8d`. La app corrió en local (`next dev`) y los avisos llegaron por el relay oficial de SPIDI.

Este informe no es una aprobación: quien certifica es SPIDI, en su reunión, y contra el **sandbox**. Aquí se separa lo que está demostrado con hechos de lo que falta.

## Primer hallazgo: no hemos tocado el sandbox

La certificación se valida contra `https://sandbox.api.spidipagos.com` («Entornos y URLs»; «Pasar a producción»). Sus credenciales las entrega SPIDI y **todavía no las tenemos**. Todo lo de abajo está probado en el simulador y hay que repetirlo en el sandbox antes de pedir la reunión.

## Demostrado

### Los cinco hechos funcionales

| Hecho | Evidencia |
|---|---|
| **1. El estado se confirma desde el servidor** | Los créditos solo se entregan después de leer `GET /api/v1/ext/payment-sessions/status/{id}` (`handleSessionNotice`, `refreshPurchase`, `reconcilePurchases` en `src/lib/billing/ve-purchases.ts`). El regreso a la URL de éxito solo vuelve a consultar ese estado. Sesión `ses_4defa31d7b4b4456`: se forzó `paid`, el aviso llegó por `relay` con 200 y la compra quedó pagada con +1,000 créditos. |
| **2. Se verifica la firma y se rechaza la que no cuadra** | Reto `POST /console/challenges/signature`: `passed: true`, `status: 401` («aceptaste el webhook legítimo (200) y rechazaste el de firma corrupta (401)»). El mismo aviso sin `spidi-timestamp` → 401. Hitos del simulador `endpoint` y `signature` marcados. |
| **3. Deduplicación por `idempotency-key`** | Tabla `mispidi_notices` (migración 76). Al reenviar el aviso `paid` con su clave original, la respuesta fue `200 {"duplicate":true}` y los créditos no se repitieron. Con el receptor en pausa (sesión `ses_c5d664b972694f6a`), el simulador entregó 3 veces con la misma clave (timeout, timeout, 200): quedó **1** aviso registrado y +1,000 créditos una sola vez. |
| **4. Desenlaces malos** | `failed` (`ses_1912faa662a14873`) → la compra queda fallida y sin créditos. `expired` (`ses_3d98831d37d24764`) → vencida y sin créditos. `accreditation_failed` (`ses_f03a9637935045ed`) → la compra sigue pagada (el pagador sí pagó) y se anota «Mispidi: acreditación a la cuenta fallida» para revisarlo con SPIDI. Además, el cron da por vencidas las compras pendientes con más de un día. |
| **5. La configuración no está en el código** | Todo viene de variables de entorno: `MISPIDI_*` en vivo y `MISPIDI_TEST_*` en modo de prueba. En vivo `MISPIDI_BASE_URL` es obligatoria, sin valor por defecto, porque SPIDI pide declarar el entorno. Pasar a producción es cambiar variables. |

**Los dos tiempos.** `paid` entrega los créditos. `accredited` no cambia el `status`, que se queda en `paid`. La aplicación lee la fase 2 en `session_payment.receiver_credits` para completar el comprobante: antes de la fase 2 el comprobante estaba vacío; después mostró la referencia `1142` y Bs 6.00.

### Los cuatro elementos obligatorios de la pantalla

En Configuración → Facturación, para negocios de Venezuela (`src/components/billing/credit-purchase-card.tsx`):

| Elemento | Dónde está |
|---|---|
| **Atribución «Desarrollado por SPIDI»** | Debajo del botón de pago y al pie de cada comprobante. ⚠️ **Falta el logotipo** (ver «No demostrado»). |
| **Comprobante que llega al pagador** | En el historial «Tus compras» → «Ver comprobante». Trae el enlace al comprobante oficial de SPIDI si viene en la respuesta. |
| **Identificación del pago** | En el comprobante: quién pagó, cédula o RIF, monto en US$ y en Bs, tasa BCV, método, banco, referencia bancaria (solo la parte a la izquierda del `\|`, como indica «Success URL: verificar status») y número de transacción SPIDI. |
| **Botón bloqueado mientras se procesa** | El botón «Pagar US$ X con Bs y Cripto» queda deshabilitado (`aria-busy`) desde el clic hasta que el navegador sale hacia SPIDI. Si hay error, se habilita de nuevo **solo cuando ya se sabe** que la sesión no se creó. Cada clic crea una sesión nueva y no hay ningún débito en nuestra pantalla. |

## No demostrado

1. **El sandbox.** Nada de lo anterior está repetido contra `sandbox.api.spidipagos.com`. Hay que pedirle las credenciales a SPIDI.
2. **El logotipo de SPIDI.** Hoy la atribución es solo texto. Hay que pedirle el archivo al asesor de SPIDI.
3. **Los campos del comprobante en el sandbox.** El simulador manda `nombre`, `cedula` y `banco` en `payment_details`, pero no `bcv_rate_usd_ves`, `spidi_transaction_id` ni `spidi_transaction_url`. El código lee los nombres documentados (`payer_name`, `payer_identifier`, `bank_name`, `bank_reference_id`, `bcv_rate_usd_ves`, `action_date`, `spidi_transaction_*`) y también los del simulador, pero eso solo se confirma con un pago en el sandbox.
4. **Hito «duplicate» del simulador.** La deduplicación está demostrada con nuestra propia evidencia (punto 3 arriba), pero el simulador no marcó su hito `duplicate`. No está documentado qué exige para marcarlo.
5. **Endpoint público con claves.** `https://whasalia.com/api/billing/mispidi/webhook` responde desde fuera: hoy da 503 porque no hay claves configuradas. El ciclo desplegado, sin relay (hecho 4 de «cerrar el ciclo»), falta: hay que hacerlo después de fusionar y poner las `MISPIDI_TEST_*` en Railway.
6. **Límite de peticiones (429).** En producción SPIDI siempre aplica un límite («fidelidad»: `freno-a-voluntad`). Si Mispidi responde 429 al crear el pago, la app muestra «Mispidi no respondió» y no reintenta sola. No se ensayó.
7. **Cripto en el convenio.** El botón dice «con Bs y Cripto», como recomienda la guía «Botón». Si el convenio de producción no tiene cripto activado, hay que cambiar el texto.

## Fuera de alcance

- **Mover dinero real.** No se ejecutó ningún pago real ni se tocó producción.
- **SDK.** No se usa; el pago es por Botón, en la página de SPIDI.
- **Kit de Marca** (banners, piezas para redes). Lo entrega el asesor de SPIDI.
- **Datos formales de la empresa** para el paso 3. Los prepara el comercio.

## Diferencias del simulador que importan (`GET /fidelidad`)

- `freno-a-voluntad` y `cabeceras-de-freno-sin-verificar`: en producción hay 429 siempre (punto 6).
- `sin-idempotencia`: el simulador no lee claves de idempotencia al crear sesiones. Nosotros enviamos una `Idempotency-Key` nueva en cada creación; cómo la trata el sandbox está pendiente de medir.
- `operaciones-de-ejemplo`, `continue-on-error-ignorado`, `split-sin-habilitar-no-se-rechaza` y `vencimiento-en-el-pasado`: no aplican, porque no usamos Paradas, Solicitudes en lote ni split.

## Cómo repetir

1. Pon las claves del simulador en `MISPIDI_*` y `MISPIDI_TEST_*` (con `MISPIDI_BASE_URL=https://sim.mispidi.com`) y `SIM_TOKEN`, `SIM_CONSOLE` y `SIM_ACCOUNT`.
2. Corre:

   ```bash
   TEST_DATABASE_URL=… npx vitest run src/lib/billing/mispidi.live.int.test.ts
   ```

3. Para el ciclo con la app real: levanta `next dev` y el relay (`npx https://docs.mispidi.com/relay/spidi-sim-relay.tgz --key <token> --mock https://sim.mispidi.com`), crea una compra con `origin` local y fuerza los desenlaces con `/control/sessions/:id/outcome`.
