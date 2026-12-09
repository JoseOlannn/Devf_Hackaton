"use client";

import React, { useEffect, useState } from "react";
import { Crosshair, PlusCircle, ShieldAlert, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { useRole } from "@/context/RoleContext";
import { ApiError, createRoute } from "@/lib/api";
import type { RouteSummary, TipoOperacion } from "@/types/api";

interface RouteCreateModalProps {
  open: boolean;
  pickMode: boolean;
  pickedCoords: { lat: number; lng: number } | null;
  onTogglePickMode: () => void;
  onClose: () => void;
  onCreated: (route: RouteSummary) => void;
}

export function RouteCreateModal({
  open,
  pickMode,
  pickedCoords,
  onTogglePickMode,
  onClose,
  onCreated,
}: RouteCreateModalProps) {
  const { activeRole, hasRole } = useRole();
  const canCreate = hasRole("planeador_rutas", "direccion_comite");

  const [nombre, setNombre] = useState("");
  const [tipoOperacion, setTipoOperacion] = useState<TipoOperacion>("educativa");
  const [estado, setEstado] = useState("Guanajuato");
  const [municipio, setMunicipio] = useState("Silao");
  const [localidad, setLocalidad] = useState("");
  const [latitud, setLatitud] = useState("20.9200");
  const [longitud, setLongitud] = useState("-101.4500");
  const [poblacion, setPoblacion] = useState("550");
  const [rezago, setRezago] = useState("32.5");
  const [duracion, setDuracion] = useState("6");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (pickedCoords) {
      setLatitud(String(pickedCoords.lat));
      setLongitud(String(pickedCoords.lng));
    }
  }, [pickedCoords]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCreate) return;
    setSubmitting(true);
    setError(null);
    try {
      const created = await createRoute(
        {
          nombre: nombre.trim(),
          tipo_operacion: tipoOperacion,
          estado: estado.trim(),
          municipio: municipio.trim(),
          localidad: localidad.trim(),
          latitud: Number(latitud),
          longitud: Number(longitud),
          poblacion_objetivo: Number(poblacion),
          rezago_educativo_pct: Number(rezago),
          duracion_meses: Number(duracion),
        },
        activeRole
      );
      setNombre("");
      setLocalidad("");
      onCreated(created);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "No se pudo registrar la ruta candidata."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="border-traxion-emerald/40">
      <CardHeader className="flex-row items-center justify-between bg-traxion-emerald-soft/40">
        <div>
          <CardTitle>Nueva Ruta Candidata</CardTitle>
          <p className="text-xs text-traxion-muted">
            Captura expediente georreferenciado y demanda social (INEA/INAEBA o corporativa)
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={onClose} aria-label="Cerrar formulario">
          <X className="h-4 w-4" />
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {!canCreate && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Tu rol actual (<strong className="font-mono">{activeRole}</strong>) es de solo lectura en altas.
              Cambia a <strong>Planeador de Rutas</strong> o <strong>Dirección / Comité</strong> arriba para crear rutas.
            </span>
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="sm:col-span-2">
            <Label htmlFor="ruta-nombre">Nombre de la Ruta</Label>
            <Input
              id="ruta-nombre"
              required
              minLength={3}
              placeholder="Ej. Ruta 34 - Comunidad San Felipe"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
            />
          </div>

          <div>
            <Label htmlFor="ruta-tipo">Tipo de Operación</Label>
            <Select
              id="ruta-tipo"
              value={tipoOperacion}
              onChange={(e) => setTipoOperacion(e.target.value as TipoOperacion)}
            >
              <option value="educativa">Educativa (En Ruta por la Educación)</option>
              <option value="corporativa">Corporativa</option>
            </Select>
          </div>

          <div>
            <Label htmlFor="ruta-estado">Estado</Label>
            <Input
              id="ruta-estado"
              required
              value={estado}
              onChange={(e) => setEstado(e.target.value)}
            />
          </div>

          <div>
            <Label htmlFor="ruta-municipio">Municipio</Label>
            <Input
              id="ruta-municipio"
              required
              value={municipio}
              onChange={(e) => setMunicipio(e.target.value)}
            />
          </div>

          <div>
            <Label htmlFor="ruta-localidad">Localidad</Label>
            <Input
              id="ruta-localidad"
              required
              placeholder="Ej. Comanjilla"
              value={localidad}
              onChange={(e) => setLocalidad(e.target.value)}
            />
          </div>

          <div>
            <Label htmlFor="ruta-lat">Latitud (WGS84)</Label>
            <Input
              id="ruta-lat"
              type="number"
              step="0.00001"
              required
              value={latitud}
              onChange={(e) => setLatitud(e.target.value)}
              className="font-mono"
            />
          </div>

          <div>
            <Label htmlFor="ruta-lng">Longitud (WGS84)</Label>
            <Input
              id="ruta-lng"
              type="number"
              step="0.00001"
              required
              value={longitud}
              onChange={(e) => setLongitud(e.target.value)}
              className="font-mono"
            />
          </div>

          <div className="flex items-end">
            <Button
              type="button"
              variant={pickMode ? "danger" : "outline"}
              className="w-full"
              onClick={onTogglePickMode}
            >
              <Crosshair className="h-4 w-4" />
              {pickMode ? "Haz clic en el mapa..." : "Seleccionar en Mapa"}
            </Button>
          </div>

          <div>
            <Label htmlFor="ruta-pob">Población Beneficiaria</Label>
            <Input
              id="ruta-pob"
              type="number"
              min={1}
              required
              value={poblacion}
              onChange={(e) => setPoblacion(e.target.value)}
              className="font-mono"
            />
          </div>

          <div>
            <Label htmlFor="ruta-rezago">Rezago Educativo INEA (%)</Label>
            <Input
              id="ruta-rezago"
              type="number"
              min={0}
              max={100}
              step="0.1"
              required
              value={rezago}
              onChange={(e) => setRezago(e.target.value)}
              className="font-mono"
            />
          </div>

          <div>
            <Label htmlFor="ruta-duracion">Duración (meses)</Label>
            <Input
              id="ruta-duracion"
              type="number"
              min={1}
              max={120}
              required
              value={duracion}
              onChange={(e) => setDuracion(e.target.value)}
              className="font-mono"
            />
          </div>

          <div className="flex items-center justify-end gap-2 sm:col-span-2 lg:col-span-3 pt-1">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={!canCreate || submitting}>
              <PlusCircle className="h-4 w-4" />
              {submitting ? "Guardando..." : "Registrar Ruta Candidata"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
