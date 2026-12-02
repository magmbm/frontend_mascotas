import { useAuth } from 'react-oidc-context';
import { API_URL } from '../../config/Api';
import { obtenerIdUsuarioGuardado, resolverIdUsuario } from '../../utils/usuarioStorage';
import './Citas.css';
import { useEffect, useState } from 'react';
import 'bootstrap/dist/css/bootstrap.min.css';
import { diaEsmayorQueHoy, encontrarLunes, esBisiesto, esDiaHabil } from '../../utils/dates';
import type { Motivo } from '../../utils/types';

const SEMANAS = ["Esta Semana", "Próxima Semana", "En 3 Semanas", "En 4 Semanas"];
const ESPECIES = ["Perro", "Gato", "Hamster"];
const DIAS_POR_SEMANA = 5; // Lunes a Viernes

const MESES = [
    "enero", "febrero", "marzo", "abril", "mayo", "junio",
    "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

const formatearDiaBoton = (fecha: Date): string => {
    const texto = fecha.toLocaleDateString("es-CL", {
        weekday: "long",
        day: "numeric",
        month: "short",
    });
    return texto.charAt(0).toUpperCase() + texto.slice(1);
};

const formatearFechaResumen = (fecha: Date): string => {
    const dia = fecha.getDate();
    const mes = MESES[fecha.getMonth()];
    const anio = fecha.getFullYear();
    const hora = fecha.toLocaleTimeString("es-CL", {
        hour: "2-digit",
        minute: "2-digit",
    });
    return `${dia} de ${mes} del ${anio}, ${hora}`;
};

type ResultadoEnvio = { tipo: "ok" | "error"; texto: string } | null;

export const AgendarCitas: React.FC = () => {
    const auth = useAuth();
    const [nombreMascota, setNombreMascota] = useState("");
    const [especie, setEspecie] = useState("Perro");
    const [motivo, setMotivo] = useState<number>(0);
    const [motivos, setMotivos]= useState<Motivo[]>();
    const [etapa, setEtapa] = useState<number>(0);
    const [semana, setSemana] = useState(0);
    const [dia, setDia] = useState<number | null>(null);
    const [hora, setHora] = useState("09:00");
    const [enviando, setEnviando] = useState(false);
    const [resultado, setResultado] = useState<ResultadoEnvio>(null);
    const [precioCita, setPrecioCita]= useState(0);
    const [precio, setPrecio]= useState(0);
    const [offsetSemanas, setOffsetSemanas]= useState(0);

    const obtenerDiasSemana = (): Date[] => {
        const hoy = new Date();
        if (offsetSemanas > 0) {
            const lunes= encontrarLunes(hoy);
            
            return Array.from({ length: DIAS_POR_SEMANA }, (_, i) => {
                const fecha = new Date(hoy);
                fecha.setDate((lunes + (offsetSemanas * 7)) + i);
                return fecha;
            });
        }
        hoy.setHours(0, 0, 0, 0);

        const diaActual = hoy.getDay();


        return Array.from({ length: (DIAS_POR_SEMANA - diaActual) }, (_, i) => {
            const fecha = new Date(hoy);
            if (diaEsmayorQueHoy(diaActual, i) && esDiaHabil(diaActual + i)) 
                console.log("");
                fecha.setDate((hoy.getDate() + 1) + i );
                return fecha;
        });
    };

    console.log("Prueba de sumar fecha");
    const fecha= new Date();
    fecha.setDate((fecha.getDate() + 16));
    console.log(fecha);
    const email = (auth.user?.profile.email as string) ?? "";
    const diasSemana = obtenerDiasSemana();
    console.log("Dias Semana");
    console.log(diasSemana);
    console.log(dia);
    const fechaSeleccionada = dia !== null ? diasSemana[dia] : null;
    const anio= 2028;
    console.log("Is bisiesto:" + anio);
    console.log(esBisiesto(anio));

    const seleccionarSemana = (offset: number) => {
        setSemana(offset);
        setDia(null);
        setResultado(null);
    };

    const getMotivos= async ()=> {
        try {
            const token= auth.user?.access_token;
            const response= await fetch(`${API_URL}/api/motivos/listar`, {
                method : "GET",
                headers : {
                    "Content-Type": "application/json", 
                    Authorization: `Bearer ${token}`,
                }
            })
            const data= await response.json();
            console.log("Todos los motivos: ");
            console.log(data);
            setMotivos(data);
        } catch (err : any) {
            console.log("Error al traer motivos: ", err);
        }
    }

    useEffect(()=> {
        getMotivos();
    }, []);

    const registrarPago= async ()=> {
        const token = auth.user?.access_token;
        const monto= motivos[motivo-1].precio_motivo.toString();

        try {
            const response= await fetch(`${API_URL}/api/pagos/registrar?monto=${monto}`, {
                method : "POST",
                headers : {
                    "monto" : monto,
                    Authorization: `Bearer ${token}`,
                }
            })
            //console.log(monto);
            //console.log("Response");
            //console.log(response);
            if (response.ok) return true;
            return false;
        } catch (err : any) {
            console.error("Error al registrar el pago:", err);
            return false;
        }
    }

    const registrarLogs= async ()=> {
        const token = auth.user?.access_token;

        try {
            const response= await fetch(`${API_URL}/api/pagos/logs/registrar`, {
                method : "POST",
                headers : {
                    Authorization: `Bearer ${token}`,
                },
                body : JSON.stringify({
                    log : "Cita agendada"
                })
            })
            if (response.status === 201 || response.ok) {
                console.log("¡Logs registrado con éxito!");
                return true;
            } else {
              console.log(response.status);
              return false;
            }
        } catch (err : any) {
            return false;
        }
    }


    const agendar_cita = async () => {
        const token = auth.user?.access_token;

        if (!nombreMascota.trim()) {
            setResultado({ tipo: "error", texto: "Debes indicar el nombre de tu mascota." });
            setEtapa(0);
            return;
        }

        if (!fechaSeleccionada) {
            setResultado({ tipo: "error", texto: "Debes elegir un día para la atención." });
            return;
        }

        if (!/^\d{2}:\d{2}$/.test(hora)) {
            setResultado({ tipo: "error", texto: "Debes indicar una hora válida para la atención." });
            return;
        }

        setEnviando(true);
        setResultado(null);

        try {
            // fk_owner se toma del id_usuario guardado en localStorage.
            let idUsuario = obtenerIdUsuarioGuardado(email);

            if (idUsuario === null) {
                // Respaldo: si todavía no está guardado, lo resolvemos y guardamos.
                idUsuario = await resolverIdUsuario(token, email);
            }

            if (idUsuario === null) {
                setResultado({
                    tipo: "error",
                    texto: "No se pudo identificar tu id de usuario. Vuelve a iniciar sesión o contacta al administrador.",
                });
                return;
            }

            const anio = fechaSeleccionada.getFullYear();
            const mes = String(fechaSeleccionada.getMonth() + 1).padStart(2, "0");
            const diaMes = String(fechaSeleccionada.getDate()).padStart(2, "0");

            // Mismas columnas que valida la Lambda CRUDCita (COLUMNAS_CITA).
            console.log(motivo);
            console.log(typeof motivo);
            const cita = {
                fecha_hora_cita: `${anio}-${mes}-${diaMes}T${hora}:00`,
                nombre_mascota: nombreMascota.trim(),
                especie_mascota: especie,
                fk_owner: idUsuario,
                fk_vet: 1, // pendiente: se definirá en la BD
                fk_motivo : motivo
            };

            console.log(cita);
            const response = await fetch(`${API_URL}/api/citas/registrar`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({
                    asunto: `Solicitud de cita - ${motivo}`,
                    mensaje: JSON.stringify(cita),
                }),
            }
            );

            if (!response.ok) {
                throw new Error(`Error ${response.status}: ${response.statusText}`);
            }

            // El backend responde ResponseEntity<String> con el messageId de SNS.
            const messageId = (await response.text()).trim();
            console.log("Cita enviada, messageId:", messageId);

            const pago= await registrarPago();
            const logs= await registrarLogs();
            console.log("Logs: " + logs);
            if (pago) {
                setResultado({
                    tipo: "ok",
                    texto: messageId
                        ? `Cita solicitada correctamente. ID del mensaje: ${messageId}`
                        : "Cita solicitada correctamente.",
                });
            }
        } catch (err: any) {
            console.error("Error al agendar la cita:", err);
            setResultado({
                tipo: "error",
                texto: "No se pudo enviar la solicitud de cita. Intenta nuevamente.",
            });
        } finally {
            setEnviando(false);
        }
    };

    return (
        <div className="citas-cont">
            {etapa === 0 && (
                <>
                    <div className="citas-header">
                        <h2 className="titulo">Cuéntanos de tu mascota</h2>
                        <div className="btn-mascotas-cont">
                            {ESPECIES.map((opcion) => (
                                <button
                                    key={opcion}
                                    type="button"
                                    className={`btn btn-mascotas shadow ${especie === opcion ? "btn-cita-activo" : ""}`}
                                    onClick={() => setEspecie(opcion)}
                                >
                                    {opcion}
                                </button>
                            ))}
                        </div>
                        <p className="label label-nombre-mascota">Nombre de tu mascota</p>
                        <input
                            type="text"
                            id="nombre-mascota-input"
                            className="form-control"
                            placeholder="Ej. Firulais"
                            value={nombreMascota}
                            onChange={(e) => setNombreMascota(e.target.value)}
                        />
                    </div>

                    <div className="motivo-titulo">
                        <p id="titulo-lista">¿Cómo te podemos ayudar?</p>
                    </div>
                    <div className="list-cont">
                        <ul className="lista-motivos">
                            {motivos != undefined && motivos.map((opcion) => (
                                <li>
                                    <button
                                        type="button"
                                        className={`btn btn-lista-motivos shadow ${motivo === opcion.id_motivo ? "btn-cita-activo" : ""}`}
                                        onClick={()  =>  {
                                            setMotivo(opcion.id_motivo)
                                        }}
                                    >
                                        <span className="motivo-nombre">{opcion.titulo_motivo}</span>
                                        <span className="motivo-desc">{opcion.desc_motivo}</span>
                                        <span className="motivo-precio">${opcion.precio_motivo}</span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div className="cita-acciones">
                        <button
                            type="button"
                            className="btn btn-cita btn-cita-primario"
                            disabled={!nombreMascota.trim()}
                            onClick={() => {
                                setResultado(null);
                                setEtapa(1);
                            }}
                        >
                            Continuar
                        </button>
                    </div>
                </>
            )} {etapa=== 1 && (
                <>
                    <div className="citas-header">
                        <h2 className="titulo">Elige una hora para la atención</h2>
                        <div className="btn-semanas-cont">
                            {SEMANAS.map((opcion, index) => (
                                <button
                                    key={opcion}
                                    type="button"
                                    className={`btn btn-fechas-semanas shadow ${semana === index ? "btn-cita-activo" : ""}`}
                                    onClick={() => {
                                        seleccionarSemana(index)
                                        setOffsetSemanas(index);
                                        
                                    }}
                                >
                                    {opcion}
                                </button>
                            ))}
                        </div>
                    </div>

                    <ul className="lista-fechas-cont">
                        {diasSemana.map((fecha, index) => (
                            <li key={fecha.toISOString()}>
                                <button
                                    type="button"
                                    className={`btn btn-lista-fechas ${dia === index ? "btn-cita-activo" : ""}`}
                                    onClick={() => {
                                        setDia(index);
                                        setResultado(null);
                                    }}
                                >
                                    {formatearDiaBoton(fecha)}
                                </button>
                            </li>
                        ))}
                    </ul>

                    <div className="cita-hora">
                        <label htmlFor="hora-cita">Hora de la atención</label>
                        <input
                            type="time"
                            id="hora-cita"
                            className="form-control"
                            value={hora}
                            onChange={(e) => {
                                setHora(e.target.value);
                                setResultado(null);
                            }}
                            required
                        />
                    </div>

                    {resultado && (
                        <p className={`cita-resultado ${resultado.tipo === "ok" ? "cita-resultado-ok" : "cita-resultado-error"}`}>
                            {resultado.texto}
                        </p>
                    )}

                    <div className="cita-acciones">
                        <button
                            type="button"
                            className="btn btn-cita"
                            disabled={enviando}
                            onClick={() => {
                                setResultado(null);
                                setEtapa(0);
                            }}
                        >
                            Volver
                        </button>
                        <button
                            type="button"
                            className="btn btn-cita btn-cita-primario"
                            disabled={!nombreMascota.trim()}
                            onClick={() => {
                                setResultado(null);
                                setEtapa(2);
                            }}
                        >
                            Continuar
                        </button>
                    </div>
                </>
            )} {etapa=== 2 && (
                <>
                <div className="citas-header">
                        <h2 className="titulo">Resumen de tu cita</h2>
                </div>
                <p className='titulos-resumen-cita'>Información general</p>
                <ul className='resumen-cont'>
                    <li>
                        <p><span className="resumen-etiqueta">Motivo:</span> <span className="resumen-valor">{motivos[motivo-1].titulo_motivo}</span></p>
                    </li>
                    <li>
                        <p><span className="resumen-etiqueta">Fecha:</span> <span className="resumen-valor">{formatearFechaResumen(new Date())}</span></p>
                    </li>
                    <li>
                        <p><span className="resumen-etiqueta">Precio:</span> <span className="resumen-valor">${motivos[motivo-1].precio_motivo}</span></p>
                    </li>
                </ul>

                <p className='titulos-resumen-cita'>Información de la mascota</p>
                <ul className='resumen-cont'>
                    <li>
                        <p><span className="resumen-etiqueta">Nombre Mascota:</span> <span className="resumen-valor">{nombreMascota}</span></p>
                    </li>
                    <li>
                        <p><span className="resumen-etiqueta">Especie:</span> <span className="resumen-valor">{especie}</span></p>
                    </li>
                </ul>
                    {resultado && (
                        <p className={`cita-resultado ${resultado.tipo === "ok" ? "cita-resultado-ok" : "cita-resultado-error"}`}>
                            {resultado.texto}
                        </p>
                    )}

                    <div className="cita-acciones">
                        <button
                            type="button"
                            className="btn btn-cita"
                            disabled={enviando}
                            onClick={() => {
                                setResultado(null);
                                setEtapa(1);
                            }}
                        >
                            Volver
                        </button>
                        <button
                            type="button"
                            className="btn btn-cita btn-cita-primario"
                            disabled={enviando || !fechaSeleccionada || !hora}
                            onClick={agendar_cita}
                        >
                            {enviando ? "Enviando..." : "Agendar cita"}
                        </button>
                    </div>
                </>
            )}
        </div>
    );
};
