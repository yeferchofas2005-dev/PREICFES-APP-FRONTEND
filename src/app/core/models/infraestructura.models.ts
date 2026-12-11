export interface LocalidadItem {
  idLocalidad: number;
  nombre: string;
  totalNodos: number;
}

export interface LocalidadRequest {
  nombre: string;
}

export interface CoordinadorResumen {
  idUsuario: number;
  nombres: string;
  apellidos: string;
  correo: string;
  activo: boolean;
  idNodoActual: number | null;
  nombreNodoActual: string | null;
}

export interface NodoGestion {
  idNodo: number;
  idLocalidad: number;
  nombreLocalidad: string;
  nombre: string;
  descripcion: string | null;
  activo: boolean;
  totalSalones: number;
  salonesActivos: number;
  coordinadores: CoordinadorResumen[];
}

export interface NodoRequest {
  idLocalidad: number;
  nombre: string;
  descripcion?: string | null;
  activo?: boolean;
}

export interface SalonItem {
  idSalon: number;
  idNodo: number;
  nombreNodo: string;
  nombre: string;
  capacidad: number;
  activo: boolean;
  fechaCreacion: string | null;
  fechaActualizacion: string | null;
}

export interface SalonRequest {
  nombre: string;
  capacidad: number;
  activo?: boolean;
}

export interface MiNodoSalones {
  nodo: NodoGestion;
  salones: SalonItem[];
}
