"use client";

import React, { useMemo, useState } from "react";
import { Building2, PlusCircle, Search, ShieldAlert } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Select } from "@/components/ui/input";
import { useRole } from "@/context/RoleContext";
import { ApiError, createAlly } from "@/lib/api";
import type { AliadoResponse, TipoAliado } from "@/types/api";

interface AlliesCatalogPanelProps {
  allies: AliadoResponse[];
  onAllyCreated: (ally: AliadoResponse) => void;
}

export function AlliesCatalogPanel({ allies, onAllyCreated }: AlliesCatalogPanelProps) {
  const { activeRole, hasRole } = useRole();
  const canWrite = hasRole("planeador_rutas", "gestor_flota", "direccion_comite");

  const [query, setQuery] = useState("");
  const [tipoFilter, setTipoFilter] = useState<string>("");
  const [minRadius, setMinRadius] = useState<string>("");
  const [showAdd, setShowAdd] = useState(false);

  const [nombre, setNombre] = useState("");
  const [tipo, setTipo] = useState<TipoAliado>("Taller Mecanico");
  const [lat, setLat] = useState("20.6597");
  const [lng, setLng] = useState("-103.3496");
  const [radio, setRadio] = useState("45");
  const [contacto, setContacto] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rMin = Number(minRadius) || 0;
    return allies.filter((a) => {
      if (tipoFilter && a.tipo !== tipoFilter) return false;
      if (rMin > 0 && a.radio_cobertura_km < rMin) return false;
      if (q && !`${a.nombre} ${a.tipo} ${a.contacto}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [allies, query, tipoFilter, minRadius]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canWrite) return;
    setSubmitting(true);
    setError(null);
    try {
      const created = await createAlly(
        {
          nombre: nombre.trim(),
          tipo,
          latitud: Number(lat),
          longitud: Number(lng),
          radio_cobertura_km: Number(radio),
          capacidades: { homologado: true },
          contacto: contacto.trim(),
        },
        activeRole
      );
      setNombre("");
      setContacto("");
      setShowAdd(false);
      onAllyCreated(created);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Error al crear aliado.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle>Catálogo Georreferenciado de Bases y Aliados</CardTitle>
            <CardDescription>
              Bases TRAXION, talleres mecánicos homologados, conectividad satelital y energía
            </CardDescription>
          </div>
          <Button
            size="sm"
            variant={showAdd ? "outline" : "primary"}
            onClick={() => setShowAdd((prev) => !prev)}
          >
            <PlusCircle className="h-4 w-4" />
            {showAdd ? "Ocultar formulario" : "Nuevo Aliado"}
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          {showAdd && (
            <form
              onSubmit={handleCreate}
              className="grid gap-3 rounded-xl border border-traxion-border bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-3"
            >
              {!canWrite && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900 sm:col-span-2 lg:col-span-3">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    Requiere rol <strong>Planeador</strong>, <strong>Gestor de Flota</strong> o{" "}
                    <strong>Dirección</strong> para registrar aliados.
                  </span>
                </div>
              )}
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-800 sm:col-span-2 lg:col-span-3">
                  {error}
                </div>
              )}
              <div>
                <Label htmlFor="ally-name">Nombre del Aliado / Base</Label>
                <Input
                  id="ally-name"
                  required
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Ej. Taller Homologado Querétaro"
                />
              </div>
              <div>
                <Label htmlFor="ally-type">Tipo</Label>
                <Select
                  id="ally-type"
                  value={tipo}
                  onChange={(e) => setTipo(e.target.value as TipoAliado)}
                >
                  <option value="Base TRAXION">Base TRAXION</option>
                  <option value="Taller Mecanico">Taller Mecanico</option>
                  <option value="Conectividad">Conectividad</option>
                  <option value="Energia">Energia</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="ally-radius">Radio de Cobertura (km)</Label>
                <Input
                  id="ally-radius"
                  type="number"
                  min={1}
                  max={500}
                  required
                  value={radio}
                  onChange={(e) => setRadio(e.target.value)}
                  className="font-mono"
                />
              </div>
              <div>
                <Label htmlFor="ally-lat">Latitud</Label>
                <Input
                  id="ally-lat"
                  type="number"
                  step="0.0001"
                  required
                  value={lat}
                  onChange={(e) => setLat(e.target.value)}
                  className="font-mono"
                />
              </div>
              <div>
                <Label htmlFor="ally-lng">Longitud</Label>
                <Input
                  id="ally-lng"
                  type="number"
                  step="0.0001"
                  required
                  value={lng}
                  onChange={(e) => setLng(e.target.value)}
                  className="font-mono"
                />
              </div>
              <div>
                <Label htmlFor="ally-contact">Contacto</Label>
                <Input
                  id="ally-contact"
                  required
                  value={contacto}
                  onChange={(e) => setContacto(e.target.value)}
                  placeholder="soporte@aliado.mx · +52 ..."
                />
              </div>
              <div className="flex justify-end sm:col-span-2 lg:col-span-3">
                <Button type="submit" size="sm" disabled={!canWrite || submitting}>
                  {submitting ? "Guardando..." : "Guardar Aliado"}
                </Button>
              </div>
            </form>
          )}

          {/* Search & Filters */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por nombre o contacto..."
                className="pl-9"
                aria-label="Buscar aliado"
              />
            </div>
            <Select
              value={tipoFilter}
              onChange={(e) => setTipoFilter(e.target.value)}
              aria-label="Filtrar por tipo de aliado"
            >
              <option value="">Todos los tipos ({allies.length})</option>
              <option value="Base TRAXION">Base TRAXION</option>
              <option value="Taller Mecanico">Taller Mecanico</option>
              <option value="Conectividad">Conectividad</option>
              <option value="Energia">Energia</option>
            </Select>
            <Input
              type="number"
              min={0}
              value={minRadius}
              onChange={(e) => setMinRadius(e.target.value)}
              placeholder="Radio mínimo cobertura (km)"
              aria-label="Filtrar por radio mínimo"
            />
          </div>

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((ally) => (
              <div
                key={ally.id_aliado}
                className="rounded-xl border border-traxion-border bg-white p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-traxion-navy" aria-hidden="true" />
                    <h4 className="text-sm font-semibold text-traxion-navy">
                      {ally.nombre}
                    </h4>
                  </div>
                  <Badge variant={ally.tipo === "Base TRAXION" ? "navy" : "signal"}>
                    {ally.tipo}
                  </Badge>
                </div>
                <p className="mt-2 font-mono text-xs text-traxion-muted">
                  Radio cobertura: <strong className="text-traxion-ink">{ally.radio_cobertura_km} km</strong>
                </p>
                <p className="mt-1 font-mono text-[11px] text-slate-500">
                  {ally.latitud.toFixed(4)}, {ally.longitud.toFixed(4)}
                </p>
                <p className="mt-2 text-xs text-traxion-muted">{ally.contacto}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
