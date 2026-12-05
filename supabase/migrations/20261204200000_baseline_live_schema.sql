-- =============================================================================
-- Baseline del esquema vivo · TAREA-008 fase 2
--
-- Generado a partir de supabase/inspect/snapshot-20261204-{1,2,3}.json
-- (PostgreSQL 17.6, 2026-12-04T22:35:18.326923+00:00). Refleja el esquema tal como
-- está en producción, incluidos los objetos creados desde el Dashboard y los
-- SQL de la raíz que ahora están en supabase/legacy/. No corrige nada: los
-- defectos detectados se arreglan en migraciones posteriores.
--
-- En la base viva esta versión se marca como aplicada con
-- `supabase migration repair` (ver supabase/legacy/README.md). NO se ejecuta
-- contra producción.
--
-- Fuera del baseline, a propósito:
--   * tablas de respaldo productos_backup_v1 y catalog_v1_object_backup
--     (su eliminación está pendiente de aprobación del dueño);
--   * datos (catálogo, configuración, pedidos): el baseline es solo esquema;
--   * objetos de plataforma: esquemas auth/storage/realtime, extensiones
--     supabase_vault y pg_stat_statements, default privileges de Supabase;
--   * comentarios de columnas (el snapshot no los captura).
-- =============================================================================

set check_function_bodies = false;
select pg_catalog.set_config('search_path', 'public', false);

-- -----------------------------------------------------------------------------
-- Extensiones
-- -----------------------------------------------------------------------------
create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists unaccent with schema extensions;
create extension if not exists "uuid-ossp" with schema extensions;

-- -----------------------------------------------------------------------------
-- Funciones (check_function_bodies = false: los cuerpos se validan al usarse)
-- -----------------------------------------------------------------------------
-- buscar_pedido_por_folio(text)
CREATE OR REPLACE FUNCTION public.buscar_pedido_por_folio(p_folio text)
 RETURNS TABLE(folio text, cliente_nombre text, estado text, total numeric, tipo_entrega text, created_at timestamp with time zone, updated_at timestamp with time zone, detalles_json jsonb)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT
    pedido.folio,
    pedido.cliente_nombre,
    pedido.estado,
    pedido.total,
    pedido.tipo_entrega,
    pedido.created_at,
    pedido.updated_at,
    pedido.detalles_json
  FROM public.pedidos AS pedido
  WHERE upper(btrim(p_folio)) ~ '^FP-[A-Z0-9-]{4,32}$'
    AND pedido.folio = upper(btrim(p_folio))
  LIMIT 1;
$function$;

-- catalog_admin_apply_commercial_rows(uuid,jsonb)
CREATE OR REPLACE FUNCTION public.catalog_admin_apply_commercial_rows(p_product_id uuid, p_rows jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
DECLARE
  v_row JSONB;
  v_variant JSONB;
  v_presentation JSONB;
  v_tier JSONB;
  v_inventory JSONB;
  v_box JSONB;
  v_variant_id UUID;
  v_presentation_id UUID;
  v_contains_id UUID;
  v_box_id UUID;
  v_tier_id UUID;
  v_inventory_id UUID;
  v_action TEXT;
  v_results JSONB := '[]'::JSONB;
BEGIN
  IF NOT public.has_role(ARRAY['admin', 'manager']) THEN
    RAISE EXCEPTION 'catalog bulk write requires admin or manager'
      USING ERRCODE = '42501';
  END IF;

  IF p_product_id IS NULL
     OR NOT EXISTS (SELECT 1 FROM public.catalog_products WHERE id = p_product_id) THEN
    RAISE EXCEPTION 'catalog product not found' USING ERRCODE = 'P0002';
  END IF;

  IF jsonb_typeof(p_rows) IS DISTINCT FROM 'array'
     OR jsonb_array_length(p_rows) = 0
     OR jsonb_array_length(p_rows) > 50 THEN
    RAISE EXCEPTION 'catalog bulk batch must contain between 1 and 50 rows'
      USING ERRCODE = '22023';
  END IF;

  FOR v_row IN SELECT value FROM jsonb_array_elements(p_rows)
  LOOP
    BEGIN
      v_contains_id := NULL;
      v_box_id := NULL;
      v_tier_id := NULL;
      v_inventory_id := NULL;
      v_variant := COALESCE(v_row -> 'variant', '{}'::JSONB);
      v_presentation := COALESCE(v_row -> 'presentation', '{}'::JSONB);
      v_tier := NULLIF(v_row -> 'tier', 'null'::JSONB);
      v_inventory := NULLIF(v_row -> 'inventory', 'null'::JSONB);
      v_box := NULLIF(v_row -> 'box', 'null'::JSONB);
      v_variant_id := NULLIF(v_variant ->> 'id', '')::UUID;
      v_presentation_id := NULLIF(v_presentation ->> 'id', '')::UUID;
      v_action := 'updated';

      IF v_variant_id IS NOT NULL THEN
        UPDATE public.catalog_variants
        SET
          line_id = NULLIF(v_variant ->> 'line_id', '')::UUID,
          color_id = NULLIF(v_variant ->> 'color_id', '')::UUID,
          size_id = NULLIF(v_variant ->> 'size_id', '')::UUID,
          finish = NULLIF(BTRIM(v_variant ->> 'finish'), ''),
          sku = NULLIF(BTRIM(v_variant ->> 'sku'), ''),
          barcode = NULLIF(BTRIM(v_variant ->> 'barcode'), ''),
          image_url = NULLIF(BTRIM(v_variant ->> 'image_url'), ''),
          inventory_policy = COALESCE(NULLIF(v_variant ->> 'inventory_policy', ''), 'shared_base_units'),
          active = COALESCE((v_variant ->> 'active')::BOOLEAN, TRUE),
          updated_at = NOW()
        WHERE id = v_variant_id AND product_id = p_product_id
        RETURNING id INTO v_variant_id;
        IF v_variant_id IS NULL THEN
          RAISE EXCEPTION 'variant does not belong to selected product';
        END IF;
      ELSE
        SELECT id INTO v_variant_id
        FROM public.catalog_variants
        WHERE product_id = p_product_id
          AND line_id IS NOT DISTINCT FROM NULLIF(v_variant ->> 'line_id', '')::UUID
          AND color_id IS NOT DISTINCT FROM NULLIF(v_variant ->> 'color_id', '')::UUID
          AND size_id IS NOT DISTINCT FROM NULLIF(v_variant ->> 'size_id', '')::UUID
          AND finish IS NOT DISTINCT FROM NULLIF(BTRIM(v_variant ->> 'finish'), '')
        LIMIT 1;

        IF v_variant_id IS NULL THEN
          INSERT INTO public.catalog_variants (
            product_id, line_id, color_id, size_id, finish, sku, barcode,
            image_url, inventory_policy, active
          ) VALUES (
            p_product_id,
            NULLIF(v_variant ->> 'line_id', '')::UUID,
            NULLIF(v_variant ->> 'color_id', '')::UUID,
            NULLIF(v_variant ->> 'size_id', '')::UUID,
            NULLIF(BTRIM(v_variant ->> 'finish'), ''),
            NULLIF(BTRIM(v_variant ->> 'sku'), ''),
            NULLIF(BTRIM(v_variant ->> 'barcode'), ''),
            NULLIF(BTRIM(v_variant ->> 'image_url'), ''),
            COALESCE(NULLIF(v_variant ->> 'inventory_policy', ''), 'shared_base_units'),
            COALESCE((v_variant ->> 'active')::BOOLEAN, TRUE)
          )
          RETURNING id INTO v_variant_id;
          v_action := 'created';
        ELSE
          UPDATE public.catalog_variants
          SET
            sku = NULLIF(BTRIM(v_variant ->> 'sku'), ''),
            barcode = NULLIF(BTRIM(v_variant ->> 'barcode'), ''),
            image_url = NULLIF(BTRIM(v_variant ->> 'image_url'), ''),
            inventory_policy = COALESCE(NULLIF(v_variant ->> 'inventory_policy', ''), inventory_policy),
            active = COALESCE((v_variant ->> 'active')::BOOLEAN, active),
            updated_at = NOW()
          WHERE id = v_variant_id;
        END IF;
      END IF;

      IF NULLIF(BTRIM(v_presentation ->> 'contains_presentation_name'), '') IS NOT NULL THEN
        SELECT id INTO v_contains_id
        FROM public.catalog_sale_presentations
        WHERE variant_id = v_variant_id
          AND LOWER(name) = LOWER(BTRIM(v_presentation ->> 'contains_presentation_name'))
        LIMIT 1;
        IF v_contains_id IS NULL THEN
          RAISE EXCEPTION 'contained presentation not found: %',
            v_presentation ->> 'contains_presentation_name';
        END IF;
      ELSE
        v_contains_id := NULL;
      END IF;

      IF v_presentation_id IS NULL THEN
        SELECT id INTO v_presentation_id
        FROM public.catalog_sale_presentations
        WHERE variant_id = v_variant_id
          AND LOWER(name) = LOWER(BTRIM(v_presentation ->> 'name'))
        LIMIT 1;
      END IF;

      IF v_presentation_id IS NULL THEN
        INSERT INTO public.catalog_sale_presentations (
          variant_id, name, presentation_type, base_unit, contained_quantity,
          contained_unit, contains_presentation_id, contains_quantity,
          base_units_total, base_price, minimum_order_quantity, quantity_step,
          inventory_policy, active
        ) VALUES (
          v_variant_id,
          BTRIM(v_presentation ->> 'name'),
          COALESCE(NULLIF(v_presentation ->> 'presentation_type', ''), 'otro'),
          COALESCE(NULLIF(v_presentation ->> 'base_unit', ''), 'pieza'),
          CASE WHEN v_contains_id IS NULL THEN (v_presentation ->> 'contained_quantity')::NUMERIC ELSE NULL END,
          CASE WHEN v_contains_id IS NULL THEN NULLIF(v_presentation ->> 'contained_unit', '') ELSE NULL END,
          v_contains_id,
          CASE WHEN v_contains_id IS NOT NULL THEN (v_presentation ->> 'contains_quantity')::NUMERIC ELSE NULL END,
          (v_presentation ->> 'base_units_total')::NUMERIC,
          (v_presentation ->> 'base_price')::NUMERIC,
          COALESCE((v_presentation ->> 'minimum_order_quantity')::INTEGER, 1),
          COALESCE((v_presentation ->> 'quantity_step')::INTEGER, 1),
          NULLIF(v_presentation ->> 'inventory_policy', ''),
          COALESCE((v_presentation ->> 'active')::BOOLEAN, TRUE)
        )
        RETURNING id INTO v_presentation_id;
      ELSE
        UPDATE public.catalog_sale_presentations
        SET
          name = BTRIM(v_presentation ->> 'name'),
          presentation_type = COALESCE(NULLIF(v_presentation ->> 'presentation_type', ''), presentation_type),
          base_unit = COALESCE(NULLIF(v_presentation ->> 'base_unit', ''), base_unit),
          contained_quantity = CASE WHEN v_contains_id IS NULL THEN (v_presentation ->> 'contained_quantity')::NUMERIC ELSE NULL END,
          contained_unit = CASE WHEN v_contains_id IS NULL THEN NULLIF(v_presentation ->> 'contained_unit', '') ELSE NULL END,
          contains_presentation_id = v_contains_id,
          contains_quantity = CASE WHEN v_contains_id IS NOT NULL THEN (v_presentation ->> 'contains_quantity')::NUMERIC ELSE NULL END,
          base_units_total = (v_presentation ->> 'base_units_total')::NUMERIC,
          base_price = (v_presentation ->> 'base_price')::NUMERIC,
          minimum_order_quantity = COALESCE((v_presentation ->> 'minimum_order_quantity')::INTEGER, 1),
          quantity_step = COALESCE((v_presentation ->> 'quantity_step')::INTEGER, 1),
          inventory_policy = NULLIF(v_presentation ->> 'inventory_policy', ''),
          active = COALESCE((v_presentation ->> 'active')::BOOLEAN, TRUE),
          updated_at = NOW()
        WHERE id = v_presentation_id AND variant_id = v_variant_id
        RETURNING id INTO v_presentation_id;
        IF v_presentation_id IS NULL THEN
          RAISE EXCEPTION 'presentation does not belong to selected variant';
        END IF;
      END IF;

      IF v_tier IS NOT NULL AND NULLIF(v_tier ->> 'minimum_quantity', '') IS NOT NULL THEN
        SELECT id INTO v_tier_id
        FROM public.catalog_price_tiers
        WHERE sale_presentation_id = v_presentation_id
          AND minimum_quantity = (v_tier ->> 'minimum_quantity')::INTEGER
        LIMIT 1;

        IF v_tier_id IS NULL THEN
          INSERT INTO public.catalog_price_tiers (
            sale_presentation_id, minimum_quantity, maximum_quantity,
            price_per_presentation, label, active
          ) VALUES (
            v_presentation_id,
            (v_tier ->> 'minimum_quantity')::INTEGER,
            NULLIF(v_tier ->> 'maximum_quantity', '')::INTEGER,
            (v_tier ->> 'price_per_presentation')::NUMERIC,
            NULLIF(BTRIM(v_tier ->> 'label'), ''),
            COALESCE((v_tier ->> 'active')::BOOLEAN, TRUE)
          )
          RETURNING id INTO v_tier_id;
        ELSE
          UPDATE public.catalog_price_tiers
          SET
            maximum_quantity = NULLIF(v_tier ->> 'maximum_quantity', '')::INTEGER,
            price_per_presentation = (v_tier ->> 'price_per_presentation')::NUMERIC,
            label = NULLIF(BTRIM(v_tier ->> 'label'), ''),
            active = COALESCE((v_tier ->> 'active')::BOOLEAN, TRUE),
            updated_at = NOW()
          WHERE id = v_tier_id;
        END IF;
      END IF;

      IF v_box IS NOT NULL THEN
        SELECT id INTO v_box_id
        FROM public.catalog_sale_presentations
        WHERE variant_id = v_variant_id
          AND LOWER(name) = LOWER(BTRIM(v_box ->> 'name'))
        LIMIT 1;

        IF v_box_id IS NULL THEN
          INSERT INTO public.catalog_sale_presentations (
            variant_id, name, presentation_type, base_unit,
            contains_presentation_id, contains_quantity, base_units_total,
            base_price, minimum_order_quantity, quantity_step, active
          ) VALUES (
            v_variant_id,
            BTRIM(v_box ->> 'name'),
            'caja',
            COALESCE(NULLIF(v_box ->> 'base_unit', ''), 'pieza'),
            v_presentation_id,
            (v_box ->> 'contains_quantity')::NUMERIC,
            (v_box ->> 'base_units_total')::NUMERIC,
            (v_box ->> 'base_price')::NUMERIC,
            COALESCE((v_box ->> 'minimum_order_quantity')::INTEGER, 1),
            COALESCE((v_box ->> 'quantity_step')::INTEGER, 1),
            COALESCE((v_box ->> 'active')::BOOLEAN, TRUE)
          )
          RETURNING id INTO v_box_id;
        ELSE
          UPDATE public.catalog_sale_presentations
          SET
            contains_presentation_id = v_presentation_id,
            contained_quantity = NULL,
            contained_unit = NULL,
            contains_quantity = (v_box ->> 'contains_quantity')::NUMERIC,
            base_units_total = (v_box ->> 'base_units_total')::NUMERIC,
            base_price = (v_box ->> 'base_price')::NUMERIC,
            active = COALESCE((v_box ->> 'active')::BOOLEAN, TRUE),
            updated_at = NOW()
          WHERE id = v_box_id;
        END IF;
      END IF;

      IF v_inventory IS NOT NULL AND NULLIF(v_inventory ->> 'location_id', '') IS NOT NULL THEN
        INSERT INTO public.catalog_inventory (
          variant_id, sale_presentation_id, location_id, quantity, reserved_quantity
        ) VALUES (
          v_variant_id,
          CASE
            WHEN COALESCE(NULLIF(v_variant ->> 'inventory_policy', ''), 'shared_base_units')
              = 'separate_by_presentation'
            THEN v_presentation_id
            ELSE NULL
          END,
          (v_inventory ->> 'location_id')::UUID,
          COALESCE((v_inventory ->> 'quantity')::NUMERIC, 0),
          COALESCE((v_inventory ->> 'reserved_quantity')::NUMERIC, 0)
        )
        ON CONFLICT (variant_id, sale_presentation_id, location_id)
        DO UPDATE SET
          quantity = EXCLUDED.quantity,
          reserved_quantity = EXCLUDED.reserved_quantity,
          updated_at = NOW()
        RETURNING id INTO v_inventory_id;
      END IF;

      v_results := v_results || jsonb_build_array(jsonb_build_object(
        'row_key', v_row ->> 'row_key',
        'status', v_action,
        'variant_id', v_variant_id,
        'presentation_id', v_presentation_id,
        'box_id', v_box_id,
        'tier_id', v_tier_id,
        'inventory_id', v_inventory_id
      ));
    EXCEPTION WHEN OTHERS THEN
      v_results := v_results || jsonb_build_array(jsonb_build_object(
        'row_key', v_row ->> 'row_key',
        'status', 'rejected',
        'code', SQLSTATE,
        'error', SQLERRM
      ));
    END;
  END LOOP;

  RETURN jsonb_build_object('results', v_results);
END;
$function$;

-- catalog_cancel_order_inventory(uuid)
CREATE OR REPLACE FUNCTION public.catalog_cancel_order_inventory(p_order_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_order              RECORD;
  v_line               JSONB;
  v_lines              JSONB := '[]'::JSONB;
  v_variant_id         UUID;
  v_presentation_id    UUID;
  v_location_id        UUID;
  v_inventory_id       UUID;
  v_policy             TEXT;
  v_state              TEXT;
  v_base_units         NUMERIC;
  v_ordered_quantity   INTEGER;
  v_fulfilled_quantity INTEGER;
  v_reserved_needed    NUMERIC;
  v_committed_needed   NUMERIC;
  v_cancelled_at       TIMESTAMPTZ := NOW();
BEGIN
  IF NOT public.has_role(ARRAY['admin', 'manager']) THEN
    RAISE EXCEPTION 'Order cancellation requires manager permission'
      USING ERRCODE = '42501';
  END IF;

  SELECT id, folio, estado, detalles_json
  INTO v_order
  FROM public.pedidos
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_order.estado = 'Cancelado'
     AND NOT EXISTS (
       SELECT 1
       FROM jsonb_array_elements(v_order.detalles_json) item
       WHERE item ? 'variant_id'
         AND COALESCE(item ->> 'inventory_state', '') <> 'released'
     ) THEN
    RETURN jsonb_build_object(
      'folio', v_order.folio,
      'details', v_order.detalles_json,
      'replay', TRUE
    );
  END IF;

  FOR v_line IN SELECT value FROM jsonb_array_elements(v_order.detalles_json)
  LOOP
    IF COALESCE(v_line ->> 'schema', '') <> '2'
       OR COALESCE(v_line ->> 'variant_id', '') !~ '^[0-9a-fA-F-]{36}$'
       OR COALESCE(v_line ->> 'sale_presentation_id', '') !~ '^[0-9a-fA-F-]{36}$'
       OR COALESCE(v_line ->> 'inventory_location_id', '') !~ '^[0-9a-fA-F-]{36}$' THEN
      RAISE EXCEPTION 'Order contains a non-V2 inventory line'
        USING ERRCODE = '22023';
    END IF;

    v_state := COALESCE(v_line ->> 'inventory_state', '');
    IF v_state = 'released' THEN
      v_lines := v_lines || jsonb_build_array(v_line);
      CONTINUE;
    END IF;
    IF v_state NOT IN ('reserved', 'committed') THEN
      RAISE EXCEPTION 'Order inventory state is invalid'
        USING ERRCODE = '23514';
    END IF;

    v_variant_id := (v_line ->> 'variant_id')::UUID;
    v_presentation_id := (v_line ->> 'sale_presentation_id')::UUID;
    v_location_id := (v_line ->> 'inventory_location_id')::UUID;
    v_ordered_quantity := (v_line ->> 'cantidad')::INTEGER;
    v_fulfilled_quantity := COALESCE(
      NULLIF(v_line ->> 'cantidad_surtida', '')::INTEGER,
      v_ordered_quantity
    );

    SELECT
      COALESCE(presentation.inventory_policy, variant.inventory_policy),
      presentation.base_units_total
    INTO v_policy, v_base_units
    FROM public.catalog_sale_presentations presentation
    JOIN public.catalog_variants variant
      ON variant.id = presentation.variant_id
    WHERE presentation.id = v_presentation_id
      AND variant.id = v_variant_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Catalog presentation no longer exists'
        USING ERRCODE = 'P0002';
    END IF;

    IF v_policy = 'shared_base_units' THEN
      v_reserved_needed := v_ordered_quantity * v_base_units;
      v_committed_needed := v_fulfilled_quantity * v_base_units;
    ELSE
      v_reserved_needed := v_ordered_quantity;
      v_committed_needed := v_fulfilled_quantity;
    END IF;

    SELECT inventory.id INTO v_inventory_id
    FROM public.catalog_inventory inventory
    WHERE inventory.variant_id = v_variant_id
      AND inventory.location_id = v_location_id
      AND (
        (v_policy = 'shared_base_units' AND inventory.sale_presentation_id IS NULL)
        OR
        (v_policy <> 'shared_base_units'
          AND inventory.sale_presentation_id = v_presentation_id)
      )
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Inventory row no longer exists'
        USING ERRCODE = 'P0002';
    END IF;

    IF v_state = 'reserved' THEN
      UPDATE public.catalog_inventory
      SET
        reserved_quantity = reserved_quantity - v_reserved_needed,
        updated_at = NOW()
      WHERE id = v_inventory_id
        AND reserved_quantity >= v_reserved_needed;
    ELSE
      UPDATE public.catalog_inventory
      SET
        quantity = quantity + v_committed_needed,
        updated_at = NOW()
      WHERE id = v_inventory_id;
    END IF;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Reserved inventory is no longer consistent'
        USING ERRCODE = '23514';
    END IF;

    v_lines := v_lines || jsonb_build_array(
      v_line || jsonb_build_object('inventory_state', 'released')
    );
  END LOOP;

  UPDATE public.pedidos
  SET
    estado = 'Cancelado',
    detalles_json = v_lines,
    notificado_estado = NULL,
    fecha_cancelado = v_cancelled_at,
    updated_at = v_cancelled_at
  WHERE id = p_order_id;

  RETURN jsonb_build_object(
    'folio', v_order.folio,
    'details', v_lines,
    'cancelled_at', v_cancelled_at,
    'replay', FALSE
  );
END;
$function$;

-- catalog_check_inventory_policy()
CREATE OR REPLACE FUNCTION public.catalog_check_inventory_policy()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  effective_policy TEXT;
BEGIN
  SELECT COALESCE(sp.inventory_policy, v.inventory_policy)
    INTO effective_policy
    FROM public.catalog_variants v
    LEFT JOIN public.catalog_sale_presentations sp
      ON sp.id = NEW.sale_presentation_id
    WHERE v.id = NEW.variant_id;

  IF effective_policy IS NULL THEN
    RAISE EXCEPTION 'Variant % does not exist', NEW.variant_id
      USING ERRCODE = '23503';
  END IF;

  IF effective_policy = 'shared_base_units' AND NEW.sale_presentation_id IS NOT NULL THEN
    RAISE EXCEPTION 'Inventory for shared_base_units variants must be tracked at base-unit level (sale_presentation_id NULL)'
      USING ERRCODE = '22023';
  END IF;

  IF effective_policy = 'separate_by_presentation' AND NEW.sale_presentation_id IS NULL THEN
    RAISE EXCEPTION 'Inventory for separate_by_presentation variants requires sale_presentation_id'
      USING ERRCODE = '22023';
  END IF;

  IF NEW.sale_presentation_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.catalog_sale_presentations sp
    WHERE sp.id = NEW.sale_presentation_id
      AND sp.variant_id = NEW.variant_id
  ) THEN
    RAISE EXCEPTION 'Presentation % does not belong to variant %', NEW.sale_presentation_id, NEW.variant_id
      USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$function$;

-- catalog_check_nested_same_variant()
CREATE OR REPLACE FUNCTION public.catalog_check_nested_same_variant()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  container_variant UUID;
BEGIN
  SELECT variant_id INTO container_variant
    FROM public.catalog_sale_presentations
    WHERE id = NEW.contains_presentation_id;

  IF container_variant IS NULL THEN
    RAISE EXCEPTION 'Contained presentation % does not exist', NEW.contains_presentation_id
      USING ERRCODE = '23503';
  END IF;

  IF container_variant <> NEW.variant_id THEN
    RAISE EXCEPTION 'Nested presentation must belong to the same variant'
      USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$function$;

-- catalog_create_order(text,text,text,text,jsonb,uuid,text)
CREATE OR REPLACE FUNCTION public.catalog_create_order(p_cliente_nombre text, p_cliente_telefono text, p_tipo_entrega text, p_direccion text, p_items jsonb, p_idempotency_key uuid DEFAULT NULL::uuid, p_location_slug text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_result      JSONB;
  v_location_id UUID;
  v_folio       TEXT;
BEGIN
  SELECT id INTO v_location_id
  FROM public.catalog_locations
  WHERE active = true
    AND (p_location_slug IS NULL OR slug = p_location_slug)
  ORDER BY created_at ASC
  LIMIT 1;

  IF v_location_id IS NULL THEN
    RAISE EXCEPTION 'No active inventory location configured'
      USING ERRCODE = '22023';
  END IF;

  v_result := public.catalog_create_order_core(
    p_cliente_nombre,
    p_cliente_telefono,
    p_tipo_entrega,
    p_direccion,
    p_items,
    p_idempotency_key,
    p_location_slug
  );
  v_folio := v_result ->> 'folio';

  IF v_folio IS NULL THEN
    RAISE EXCEPTION 'Order core did not return a folio';
  END IF;

  UPDATE public.pedidos p
  SET detalles_json = (
    SELECT jsonb_agg(
      CASE
        WHEN item.value ? 'variant_id' THEN
          item.value || jsonb_build_object(
            'inventory_location_id',
              COALESCE(
                NULLIF(item.value ->> 'inventory_location_id', '')::UUID,
                v_location_id
              ),
            'inventory_state',
              COALESCE(NULLIF(item.value ->> 'inventory_state', ''), 'reserved')
          )
        ELSE item.value
      END
      ORDER BY item.ordinality
    )
    FROM jsonb_array_elements(p.detalles_json) WITH ORDINALITY AS item(value, ordinality)
  )
  WHERE p.folio = v_folio;

  RETURN v_result;
END;
$function$;

-- catalog_create_order_core(text,text,text,text,jsonb,uuid,text)
CREATE OR REPLACE FUNCTION public.catalog_create_order_core(p_cliente_nombre text, p_cliente_telefono text, p_tipo_entrega text, p_direccion text, p_items jsonb, p_idempotency_key uuid DEFAULT NULL::uuid, p_location_slug text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  normalized_name     TEXT := btrim(COALESCE(p_cliente_nombre, ''));
  normalized_phone    TEXT := btrim(COALESCE(p_cliente_telefono, ''));
  normalized_delivery TEXT := lower(btrim(COALESCE(p_tipo_entrega, '')));
  normalized_address  TEXT := NULLIF(btrim(COALESCE(p_direccion, '')), '');
  orders_switch       JSONB;
  v_location_id       UUID;
  item                JSONB;
  v_index             INTEGER := 0;
  v_variant_id        UUID;
  v_pres_id           UUID;
  v_qty               INTEGER;
  v_variant           RECORD;
  v_pres              RECORD;
  v_unit_price        NUMERIC;
  v_tier_label        TEXT;
  v_needed            NUMERIC;
  v_available         NUMERIC;
  v_inv_id            UUID;
  v_lines             JSONB := '[]'::JSONB;
  v_total             NUMERIC := 0;
  created_folio       TEXT;
  canonical_total     NUMERIC;
BEGIN
  -- Interruptor de pedidos validado del lado del servidor.
  SELECT valor INTO orders_switch
  FROM public.configuracion
  WHERE clave = 'pedidos_habilitados'
  LIMIT 1;

  IF orders_switch IS NOT NULL AND (
    (jsonb_typeof(orders_switch) = 'boolean' AND orders_switch = 'false'::jsonb)
    OR (jsonb_typeof(orders_switch) = 'object'
        AND COALESCE((orders_switch ->> 'activo')::boolean, TRUE) = FALSE)
  ) THEN
    RAISE EXCEPTION 'Orders are temporarily disabled' USING ERRCODE = 'check_violation';
  END IF;

  -- Replay idempotente.
  IF p_idempotency_key IS NOT NULL THEN
    SELECT folio, total INTO created_folio, canonical_total
    FROM public.pedidos
    WHERE idempotency_key = p_idempotency_key
    LIMIT 1;

    IF FOUND THEN
      RETURN jsonb_build_object('folio', created_folio, 'total', canonical_total, 'replay', TRUE);
    END IF;
  END IF;

  -- Validaciones de cliente/entrega (idénticas a crear_pedido_publico).
  IF char_length(normalized_name) NOT BETWEEN 2 AND 120 THEN
    RAISE EXCEPTION 'Invalid customer name' USING ERRCODE = '22023';
  END IF;
  IF normalized_phone !~ '^[0-9]{10}$' THEN
    RAISE EXCEPTION 'Invalid customer phone' USING ERRCODE = '22023';
  END IF;
  IF normalized_delivery NOT IN ('tienda', 'envio') THEN
    RAISE EXCEPTION 'Invalid delivery type' USING ERRCODE = '22023';
  END IF;
  IF normalized_delivery = 'envio'
     AND char_length(COALESCE(normalized_address, '')) NOT BETWEEN 5 AND 500 THEN
    RAISE EXCEPTION 'Invalid delivery address' USING ERRCODE = '22023';
  END IF;
  IF normalized_delivery = 'tienda'
     AND char_length(COALESCE(normalized_address, '')) > 500 THEN
    RAISE EXCEPTION 'Invalid delivery address' USING ERRCODE = '22023';
  END IF;
  IF p_items IS NULL
     OR jsonb_typeof(p_items) <> 'array'
     OR jsonb_array_length(p_items) NOT BETWEEN 1 AND 50
     OR octet_length(p_items::TEXT) > 100000 THEN
    RAISE EXCEPTION 'Invalid order items' USING ERRCODE = '22023';
  END IF;

  -- Ubicación de surtido: la indicada o la primera activa (por orden de alta).
  SELECT id INTO v_location_id
  FROM public.catalog_locations
  WHERE active = true
    AND (p_location_slug IS NULL OR slug = p_location_slug)
  ORDER BY created_at ASC
  LIMIT 1;

  IF v_location_id IS NULL THEN
    RAISE EXCEPTION 'No active inventory location configured' USING ERRCODE = '22023';
  END IF;

  FOR item IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    v_index := v_index + 1;

    IF jsonb_typeof(item) <> 'object'
       OR COALESCE(item->>'variant_id', '') !~ '^[0-9a-fA-F-]{36}$'
       OR COALESCE(item->>'sale_presentation_id', '') !~ '^[0-9a-fA-F-]{36}$'
       OR COALESCE(item->>'quantity', '') !~ '^[1-9][0-9]{0,4}$' THEN
      RAISE EXCEPTION 'Invalid item in order' USING ERRCODE = '22023';
    END IF;

    v_variant_id := (item->>'variant_id')::UUID;
    v_pres_id    := (item->>'sale_presentation_id')::UUID;
    v_qty        := (item->>'quantity')::INTEGER;

    SELECT
      v.id, v.inventory_policy AS variant_policy, v.image_url AS variant_image, v.sku AS variant_sku,
      p.id AS product_id, p.name AS product_name, p.main_image_url AS product_image,
      b.name AS brand_name,
      l.name AS line_name,
      c.exact_name AS color_name,
      s.name AS size_name
    INTO v_variant
    FROM public.catalog_variants v
    JOIN public.catalog_products p ON p.id = v.product_id
    LEFT JOIN public.catalog_brands b        ON b.id = p.brand_id
    LEFT JOIN public.catalog_product_lines l ON l.id = v.line_id
    LEFT JOIN public.catalog_colors c        ON c.id = v.color_id
    LEFT JOIN public.catalog_sizes s         ON s.id = v.size_id
    WHERE v.id = v_variant_id AND v.active = true AND p.active = true;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'UNAVAILABLE: la variante de la línea % ya no está disponible', v_index
        USING ERRCODE = '22023';
    END IF;

    SELECT sp.* INTO v_pres
    FROM public.catalog_sale_presentations sp
    WHERE sp.id = v_pres_id
      AND sp.variant_id = v_variant_id
      AND sp.active = true;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'UNAVAILABLE: la presentación de la línea % ya no está disponible', v_index
        USING ERRCODE = '22023';
    END IF;

    IF v_qty < v_pres.minimum_order_quantity
       OR (v_pres.maximum_order_quantity IS NOT NULL AND v_qty > v_pres.maximum_order_quantity)
       OR (v_pres.quantity_step > 1 AND (v_qty - v_pres.minimum_order_quantity) % v_pres.quantity_step <> 0) THEN
      RAISE EXCEPTION 'INVALID_QUANTITY: cantidad inválida en la línea %', v_index
        USING ERRCODE = '22023';
    END IF;

    -- Precio canónico del servidor.
    SELECT t.price_per_presentation, t.label
      INTO v_unit_price, v_tier_label
    FROM public.catalog_price_tiers t
    WHERE t.sale_presentation_id = v_pres.id
      AND t.active = true
      AND t.minimum_quantity <= v_qty
    ORDER BY t.minimum_quantity DESC
    LIMIT 1;
    v_unit_price := COALESCE(v_unit_price, v_pres.base_price);

    -- Reserva de inventario con bloqueo de fila (evita sobreventa concurrente).
    IF COALESCE(v_pres.inventory_policy, v_variant.variant_policy) = 'shared_base_units' THEN
      v_needed := v_qty * v_pres.base_units_total;

      SELECT i.id, (i.quantity - i.reserved_quantity)
        INTO v_inv_id, v_available
      FROM public.catalog_inventory i
      WHERE i.variant_id = v_variant_id
        AND i.sale_presentation_id IS NULL
        AND i.location_id = v_location_id
      FOR UPDATE;

      IF NOT FOUND OR v_available < v_needed THEN
        RAISE EXCEPTION 'OUT_OF_STOCK: existencia insuficiente para "% %"', v_variant.product_name, v_pres.name
          USING ERRCODE = '22023';
      END IF;

      UPDATE public.catalog_inventory
      SET reserved_quantity = reserved_quantity + v_needed
      WHERE id = v_inv_id;
    ELSE
      SELECT i.id, (i.quantity - i.reserved_quantity)
        INTO v_inv_id, v_available
      FROM public.catalog_inventory i
      WHERE i.variant_id = v_variant_id
        AND i.sale_presentation_id = v_pres.id
        AND i.location_id = v_location_id
      FOR UPDATE;

      IF NOT FOUND OR v_available < v_qty THEN
        RAISE EXCEPTION 'OUT_OF_STOCK: existencia insuficiente para "% %"', v_variant.product_name, v_pres.name
          USING ERRCODE = '22023';
      END IF;

      UPDATE public.catalog_inventory
      SET reserved_quantity = reserved_quantity + v_qty
      WHERE id = v_inv_id;
    END IF;

    v_total := v_total + round(v_unit_price * v_qty, 2);
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'schema', 2,
      'variant_id', v_variant_id,
      'sale_presentation_id', v_pres.id,
      'product_id', v_variant.product_id,
      'nombre', v_variant.product_name,
      'marca', v_variant.brand_name,
      'gama', v_variant.line_name,
      'color', v_variant.color_name,
      'medida', v_variant.size_name,
      'tamano', v_variant.size_name,
      'presentacion', v_pres.name,
      'presentation_type', v_pres.presentation_type,
      'contenido_presentacion', v_pres.base_units_total,
      'unidad_base', v_pres.base_unit,
      'cantidad', v_qty,
      'precio', v_unit_price,
      'precio_base', v_pres.base_price,
      'nivel_precio', v_tier_label,
      'contenido_total', v_pres.base_units_total * v_qty,
      'sku', COALESCE(v_pres.sku, v_variant.variant_sku),
      'imagen_url', COALESCE(v_variant.variant_image, v_variant.product_image),
      'subtotal', round(v_unit_price * v_qty, 2)
    ));
  END LOOP;

  INSERT INTO public.pedidos (
    cliente_nombre,
    cliente_telefono,
    tipo_entrega,
    direccion,
    total,
    estado,
    detalles_json,
    idempotency_key
  ) VALUES (
    normalized_name,
    normalized_phone,
    normalized_delivery,
    CASE WHEN normalized_delivery = 'envio' THEN normalized_address ELSE NULL END,
    round(v_total, 2),
    'Por Surtir',
    v_lines,
    p_idempotency_key
  )
  RETURNING folio, total INTO created_folio, canonical_total;

  RETURN jsonb_build_object('folio', created_folio, 'total', canonical_total);

EXCEPTION
  WHEN unique_violation THEN
    IF p_idempotency_key IS NOT NULL THEN
      SELECT folio, total INTO created_folio, canonical_total
      FROM public.pedidos
      WHERE idempotency_key = p_idempotency_key
      LIMIT 1;

      IF FOUND THEN
        RETURN jsonb_build_object('folio', created_folio, 'total', canonical_total, 'replay', TRUE);
      END IF;
    END IF;
    RAISE;
END;
$function$;

-- catalog_fulfill_order(uuid,jsonb)
CREATE OR REPLACE FUNCTION public.catalog_fulfill_order(p_order_id uuid, p_items jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_order              RECORD;
  v_line               JSONB;
  v_request            JSONB;
  v_lines              JSONB := '[]'::JSONB;
  v_variant_id         UUID;
  v_presentation_id    UUID;
  v_location_id        UUID;
  v_inventory_id       UUID;
  v_policy             TEXT;
  v_base_units         NUMERIC;
  v_ordered_quantity   INTEGER;
  v_fulfilled_quantity INTEGER;
  v_reserved_needed    NUMERIC;
  v_fulfilled_needed   NUMERIC;
  v_unit_price         NUMERIC;
  v_tier_label         TEXT;
  v_total              NUMERIC := 0;
BEGIN
  IF NOT public.has_role(ARRAY['admin', 'manager', 'empleado']) THEN
    RAISE EXCEPTION 'Order fulfillment requires catalog picking permission'
      USING ERRCODE = '42501';
  END IF;

  IF p_order_id IS NULL
     OR p_items IS NULL
     OR jsonb_typeof(p_items) <> 'array'
     OR jsonb_array_length(p_items) NOT BETWEEN 1 AND 50 THEN
    RAISE EXCEPTION 'Invalid fulfillment payload' USING ERRCODE = '22023';
  END IF;

  SELECT id, folio, estado, total, detalles_json
  INTO v_order
  FROM public.pedidos
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_order.estado = 'Listo para Entrega'
     AND NOT EXISTS (
       SELECT 1
       FROM jsonb_array_elements(v_order.detalles_json) item
       WHERE item ? 'variant_id'
         AND COALESCE(item ->> 'inventory_state', '') <> 'committed'
     ) THEN
    RETURN jsonb_build_object(
      'folio', v_order.folio,
      'total', v_order.total,
      'details', v_order.detalles_json,
      'replay', TRUE
    );
  END IF;

  IF v_order.estado NOT IN ('Por Surtir', 'Armando Pedido') THEN
    RAISE EXCEPTION 'Order cannot be fulfilled from its current state'
      USING ERRCODE = '23514';
  END IF;

  FOR v_line IN SELECT value FROM jsonb_array_elements(v_order.detalles_json)
  LOOP
    IF COALESCE(v_line ->> 'schema', '') <> '2'
       OR COALESCE(v_line ->> 'variant_id', '') !~ '^[0-9a-fA-F-]{36}$'
       OR COALESCE(v_line ->> 'sale_presentation_id', '') !~ '^[0-9a-fA-F-]{36}$'
       OR COALESCE(v_line ->> 'inventory_location_id', '') !~ '^[0-9a-fA-F-]{36}$'
       OR COALESCE(v_line ->> 'inventory_state', '') <> 'reserved' THEN
      RAISE EXCEPTION 'Order contains a non-reserved V2 line'
        USING ERRCODE = '22023';
    END IF;

    v_variant_id := (v_line ->> 'variant_id')::UUID;
    v_presentation_id := (v_line ->> 'sale_presentation_id')::UUID;
    v_location_id := (v_line ->> 'inventory_location_id')::UUID;
    v_ordered_quantity := (v_line ->> 'cantidad')::INTEGER;

    SELECT request.value INTO v_request
    FROM jsonb_array_elements(p_items) request(value)
    WHERE request.value ->> 'variant_id' = v_line ->> 'variant_id'
      AND request.value ->> 'sale_presentation_id' =
        v_line ->> 'sale_presentation_id'
    LIMIT 1;

    IF v_request IS NULL
       OR COALESCE(v_request ->> 'quantity', '') !~ '^(0|[1-9][0-9]{0,4})$' THEN
      RAISE EXCEPTION 'Missing or invalid fulfillment line'
        USING ERRCODE = '22023';
    END IF;

    v_fulfilled_quantity := (v_request ->> 'quantity')::INTEGER;
    IF v_fulfilled_quantity > v_ordered_quantity THEN
      RAISE EXCEPTION 'Fulfilled quantity exceeds ordered quantity'
        USING ERRCODE = '22023';
    END IF;

    SELECT
      COALESCE(presentation.inventory_policy, variant.inventory_policy),
      presentation.base_units_total
    INTO v_policy, v_base_units
    FROM public.catalog_sale_presentations presentation
    JOIN public.catalog_variants variant
      ON variant.id = presentation.variant_id
    WHERE presentation.id = v_presentation_id
      AND variant.id = v_variant_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Catalog presentation no longer exists'
        USING ERRCODE = 'P0002';
    END IF;

    IF v_policy = 'shared_base_units' THEN
      v_reserved_needed := v_ordered_quantity * v_base_units;
      v_fulfilled_needed := v_fulfilled_quantity * v_base_units;
    ELSE
      v_reserved_needed := v_ordered_quantity;
      v_fulfilled_needed := v_fulfilled_quantity;
    END IF;

    SELECT inventory.id INTO v_inventory_id
    FROM public.catalog_inventory inventory
    WHERE inventory.variant_id = v_variant_id
      AND inventory.location_id = v_location_id
      AND (
        (v_policy = 'shared_base_units' AND inventory.sale_presentation_id IS NULL)
        OR
        (v_policy <> 'shared_base_units'
          AND inventory.sale_presentation_id = v_presentation_id)
      )
      AND inventory.reserved_quantity >= v_reserved_needed
      AND inventory.quantity >= v_fulfilled_needed
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Reserved inventory is no longer consistent'
        USING ERRCODE = '23514';
    END IF;

    UPDATE public.catalog_inventory
    SET
      quantity = quantity - v_fulfilled_needed,
      reserved_quantity = reserved_quantity - v_reserved_needed,
      updated_at = NOW()
    WHERE id = v_inventory_id;

    IF v_fulfilled_quantity > 0 THEN
      SELECT tier.price_per_presentation, tier.label
      INTO v_unit_price, v_tier_label
      FROM public.catalog_price_tiers tier
      WHERE tier.sale_presentation_id = v_presentation_id
        AND tier.active = true
        AND tier.minimum_quantity <= v_fulfilled_quantity
      ORDER BY tier.minimum_quantity DESC
      LIMIT 1;

      IF v_unit_price IS NULL THEN
        SELECT base_price INTO v_unit_price
        FROM public.catalog_sale_presentations
        WHERE id = v_presentation_id;
      END IF;
    ELSE
      v_unit_price := 0;
      v_tier_label := NULL;
    END IF;

    v_total := v_total + round(v_unit_price * v_fulfilled_quantity, 2);
    v_lines := v_lines || jsonb_build_array(
      v_line || jsonb_build_object(
        'cantidad_surtida', v_fulfilled_quantity,
        'encontrado', v_fulfilled_quantity > 0,
        'precio_original', v_line -> 'precio',
        'precio', v_unit_price,
        'precio_surtido', v_unit_price,
        'nivel_precio_surtido', v_tier_label,
        'subtotal', round(v_unit_price * v_fulfilled_quantity, 2),
        'contenido_surtido', v_fulfilled_quantity * v_base_units,
        'inventory_state', 'committed'
      )
    );

    v_request := NULL;
    v_unit_price := NULL;
    v_tier_label := NULL;
  END LOOP;

  UPDATE public.pedidos
  SET
    estado = 'Listo para Entrega',
    total = round(v_total, 2),
    detalles_json = v_lines,
    notificado_estado = NULL,
    updated_at = NOW()
  WHERE id = p_order_id;

  RETURN jsonb_build_object(
    'folio', v_order.folio,
    'total', round(v_total, 2),
    'details', v_lines,
    'replay', FALSE
  );
END;
$function$;

-- catalog_get_facets(text,text,text)
CREATE OR REPLACE FUNCTION public.catalog_get_facets(p_category_slug text DEFAULT NULL::text, p_collection_slug text DEFAULT NULL::text, p_search text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_result JSONB;
  v_search TEXT := NULLIF(btrim(COALESCE(p_search, '')), '');
BEGIN
  WITH RECURSIVE category_scope AS (
    SELECT c.id
    FROM public.catalog_categories c
    WHERE p_category_slug IS NOT NULL
      AND c.slug = p_category_slug
      AND c.active = true
    UNION ALL
    SELECT c.id
    FROM public.catalog_categories c
    JOIN category_scope s ON c.parent_id = s.id
    WHERE p_category_slug IS NOT NULL
      AND c.active = true
  ),
  base AS (
    SELECT
      p.id AS product_id,
      p.listing_group_mode,
      v.id AS variant_id,
      v.line_id,
      v.color_id,
      v.size_id,
      v.finish,
      b.name AS brand_name,          b.slug AS brand_slug,
      l.name AS line_name,           l.slug AS line_slug,
      c.exact_name AS color_name,    c.slug AS color_slug,  c.hex_value AS color_hex,
      cf.name AS color_family_name,  cf.slug AS color_family_slug,
      s.name AS size_name,
      sp.id AS sale_presentation_id,
      sp.base_price,
      sp.base_units_total,
      CASE
        WHEN v.inventory_policy = 'shared_base_units' THEN
          COALESCE((
            SELECT sum(i.quantity - i.reserved_quantity)
            FROM public.catalog_inventory i
            WHERE i.variant_id = v.id AND i.sale_presentation_id IS NULL
          ), 0) >= sp.base_units_total
        ELSE
          COALESCE((
            SELECT sum(i.quantity - i.reserved_quantity)
            FROM public.catalog_inventory i
            WHERE i.variant_id = v.id AND i.sale_presentation_id = sp.id
          ), 0) >= 1
      END AS sp_in_stock
    FROM public.catalog_products p
    JOIN public.catalog_variants v
      ON v.product_id = p.id AND v.active = true
    JOIN public.catalog_sale_presentations sp
      ON sp.variant_id = v.id AND sp.active = true
    LEFT JOIN public.catalog_brands b          ON b.id = p.brand_id
    LEFT JOIN public.catalog_product_lines l   ON l.id = v.line_id
    LEFT JOIN public.catalog_colors c          ON c.id = v.color_id
    LEFT JOIN public.catalog_color_families cf ON cf.id = c.color_family_id
    LEFT JOIN public.catalog_sizes s           ON s.id = v.size_id
    WHERE p.active = true
      AND (p_category_slug IS NULL OR p.category_id IN (SELECT id FROM category_scope))
      AND (p_collection_slug IS NULL OR p.id IN (
        SELECT cp.product_id
        FROM public.catalog_collection_products cp
        JOIN public.catalog_collections col ON col.id = cp.collection_id
        WHERE col.slug = p_collection_slug
          AND col.active = true
          AND (col.start_date IS NULL OR col.start_date <= NOW())
          AND (col.end_date IS NULL OR col.end_date >= NOW())
      ))
      AND (
        v_search IS NULL
        OR (SELECT bool_and(
              public.catalog_normalize_text(
                p.name || ' ' || coalesce(b.name,'') || ' ' || coalesce(l.name,'') || ' ' ||
                coalesce(c.exact_name,'') || ' ' || coalesce(cf.name,'') || ' ' ||
                coalesce(s.name,'') || ' ' || coalesce(sp.name,'')
              ) LIKE '%' || token || '%')
            FROM unnest(string_to_array(public.catalog_normalize_text(v_search), ' ')) AS token)
      )
  ),
  keyed AS (
    SELECT
      CASE
        WHEN listing_group_mode = 'line' AND line_id IS NOT NULL
          THEN product_id::text || ':' || line_id::text
        ELSE product_id::text
      END AS group_key,
      *
    FROM base
  ),
  group_prices AS (
    SELECT group_key,
           min(base_price)      AS min_price,
           bool_or(sp_in_stock) AS in_stock
    FROM keyed
    GROUP BY group_key
  )
  SELECT jsonb_build_object(
    'brands', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('slug', brand_slug, 'name', brand_name, 'count', n) ORDER BY n DESC, brand_name)
      FROM (SELECT brand_slug, brand_name, count(DISTINCT group_key) AS n FROM keyed WHERE brand_slug IS NOT NULL GROUP BY 1, 2) x
    ), '[]'::jsonb),
    'lines', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('slug', line_slug, 'name', line_name, 'count', n) ORDER BY n DESC, line_name)
      FROM (SELECT line_slug, line_name, count(DISTINCT group_key) AS n FROM keyed WHERE line_slug IS NOT NULL GROUP BY 1, 2) x
    ), '[]'::jsonb),
    'color_families', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('slug', color_family_slug, 'name', color_family_name, 'count', n) ORDER BY n DESC, color_family_name)
      FROM (SELECT color_family_slug, color_family_name, count(DISTINCT group_key) AS n FROM keyed WHERE color_family_slug IS NOT NULL GROUP BY 1, 2) x
    ), '[]'::jsonb),
    'colors', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('slug', color_slug, 'name', color_name, 'hex', color_hex, 'count', n) ORDER BY n DESC, color_name)
      FROM (SELECT color_slug, color_name, color_hex, count(DISTINCT group_key) AS n FROM keyed WHERE color_slug IS NOT NULL GROUP BY 1, 2, 3) x
    ), '[]'::jsonb),
    'sizes', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', size_id, 'name', size_name, 'count', n) ORDER BY n DESC, size_name)
      FROM (SELECT size_id, size_name, count(DISTINCT group_key) AS n FROM keyed WHERE size_id IS NOT NULL GROUP BY 1, 2) x
    ), '[]'::jsonb),
    'finishes', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('value', finish, 'count', n) ORDER BY n DESC, finish)
      FROM (SELECT finish, count(DISTINCT group_key) AS n FROM keyed WHERE finish IS NOT NULL GROUP BY 1) x
    ), '[]'::jsonb),
    'price', (
      SELECT jsonb_build_object('min', min(min_price), 'max', max(min_price))
      FROM group_prices
    ),
    'availability', (
      SELECT jsonb_build_object(
        'in_stock',     count(*) FILTER (WHERE in_stock),
        'out_of_stock', count(*) FILTER (WHERE NOT in_stock)
      )
      FROM group_prices
    )
  ) INTO v_result;

  RETURN v_result;
END;
$function$;

-- catalog_get_product_detail(text)
CREATE OR REPLACE FUNCTION public.catalog_get_product_detail(p_slug text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_product_id UUID;
  v_result     JSONB;
BEGIN
  SELECT id INTO v_product_id
    FROM public.catalog_products
    WHERE slug = p_slug AND active = true;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  WITH
  product_info AS (
    SELECT jsonb_build_object(
      'id',                 p.id,
      'name',               p.name,
      'slug',               p.slug,
      'short_description',  p.short_description,
      'description',        p.description,
      'main_image_url',     p.main_image_url,
      'listing_group_mode', p.listing_group_mode,
      'featured',           p.featured,
      'is_new',             (p.new_until IS NOT NULL AND p.new_until >= CURRENT_DATE),
      'seo_title',          p.seo_title,
      'seo_description',    p.seo_description,
      'brand',              CASE WHEN b.id IS NOT NULL THEN jsonb_build_object('id', b.id, 'name', b.name, 'slug', b.slug, 'logo_url', b.logo_url) END,
      'category',           jsonb_build_object('id', cat.id, 'name', cat.name, 'slug', cat.slug, 'parent_id', cat.parent_id)
    ) AS data
    FROM public.catalog_products p
    LEFT JOIN public.catalog_brands b ON b.id = p.brand_id
    JOIN public.catalog_categories cat ON cat.id = p.category_id
    WHERE p.id = v_product_id
  ),
  breadcrumb AS (
    WITH RECURSIVE up AS (
      SELECT c.id, c.name, c.slug, c.parent_id, 0 AS depth
      FROM public.catalog_categories c
      WHERE c.id = (SELECT category_id FROM public.catalog_products WHERE id = v_product_id)
      UNION ALL
      SELECT c.id, c.name, c.slug, c.parent_id, up.depth + 1
      FROM public.catalog_categories c
      JOIN up ON c.id = up.parent_id
    )
    SELECT jsonb_agg(jsonb_build_object('id', id, 'name', name, 'slug', slug) ORDER BY depth DESC) AS data
    FROM up
  ),
  variants_full AS (
    SELECT
      v.id            AS variant_id,
      v.line_id,
      l.name          AS line_name,
      l.slug          AS line_slug,
      l.finish_type,
      l.sort_order    AS line_sort,
      v.color_id,
      c.exact_name    AS color_name,
      c.slug          AS color_slug,
      c.hex_value     AS color_hex,
      c.internal_code AS color_code,
      v.size_id,
      s.name          AS size_name,
      s.numeric_value AS size_numeric,
      s.unit          AS size_unit,
      s.sort_order    AS size_sort,
      v.finish,
      v.sku,
      v.barcode,
      v.image_url,
      v.inventory_policy
    FROM public.catalog_variants v
    LEFT JOIN public.catalog_product_lines l ON l.id = v.line_id
    LEFT JOIN public.catalog_colors c        ON c.id = v.color_id
    LEFT JOIN public.catalog_sizes s         ON s.id = v.size_id
    WHERE v.product_id = v_product_id
      AND v.active = true
  ),
  presentations_full AS (
    SELECT
      sp.id,
      sp.variant_id,
      sp.name,
      sp.presentation_type,
      sp.base_unit,
      sp.contained_quantity,
      sp.contained_unit,
      sp.contains_presentation_id,
      sp.contains_quantity,
      sp.base_units_total,
      sp.base_price,
      sp.compare_at_price,
      sp.sku,
      sp.barcode,
      sp.minimum_order_quantity,
      sp.quantity_step,
      sp.maximum_order_quantity,
      COALESCE(sp.inventory_policy, vf.inventory_policy) AS inventory_policy,
      sp.sort_order,
      CASE
        WHEN COALESCE(sp.inventory_policy, vf.inventory_policy) = 'shared_base_units' THEN
          floor(COALESCE((
            SELECT sum(i.quantity - i.reserved_quantity)
            FROM public.catalog_inventory i
            WHERE i.variant_id = sp.variant_id AND i.sale_presentation_id IS NULL
          ), 0) / sp.base_units_total)::INTEGER
        ELSE
          COALESCE((
            SELECT sum(i.quantity - i.reserved_quantity)
            FROM public.catalog_inventory i
            WHERE i.variant_id = sp.variant_id AND i.sale_presentation_id = sp.id
          ), 0)::INTEGER
      END AS available_quantity,
      (
        SELECT jsonb_agg(jsonb_build_object(
          'minimum_quantity', t.minimum_quantity,
          'maximum_quantity', t.maximum_quantity,
          'price_per_presentation', t.price_per_presentation,
          'label', t.label
        ) ORDER BY t.minimum_quantity)
        FROM public.catalog_price_tiers t
        WHERE t.sale_presentation_id = sp.id AND t.active = true
      ) AS tiers
    FROM public.catalog_sale_presentations sp
    JOIN variants_full vf ON vf.variant_id = sp.variant_id
    WHERE sp.active = true
  )
  SELECT jsonb_build_object(
    'product',    (SELECT data FROM product_info),
    'breadcrumb', COALESCE((SELECT data FROM breadcrumb), '[]'::jsonb),
    'lines', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', l.id, 'name', l.name, 'slug', l.slug,
        'finish_type', l.finish_type, 'image_url', l.image_url,
        'colors', COALESCE((
          SELECT jsonb_agg(jsonb_build_object(
            'color_id', col.id,
            'exact_name', col.exact_name,
            'slug', col.slug,
            'hex', col.hex_value,
            'commercial_name', lc.commercial_name,
            'image_url', lc.image_url
          ) ORDER BY lc.sort_order, col.exact_name)
          FROM public.catalog_line_colors lc
          JOIN public.catalog_colors col ON col.id = lc.color_id
          WHERE lc.line_id = l.id AND lc.active = true AND col.active = true
        ), '[]'::jsonb)
      ) ORDER BY l.sort_order, l.name)
      FROM public.catalog_product_lines l
      WHERE l.active = true
        AND l.id IN (SELECT DISTINCT line_id FROM variants_full WHERE line_id IS NOT NULL)
    ), '[]'::jsonb),
    'sizes', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', size_id, 'name', size_name,
        'numeric_value', size_numeric, 'unit', size_unit
      ) ORDER BY size_sort)
      FROM (
        SELECT DISTINCT size_id, size_name, size_numeric, size_unit, size_sort
        FROM variants_full WHERE size_id IS NOT NULL
      ) ds
    ), '[]'::jsonb),
    'variants', COALESCE((
      SELECT jsonb_agg(variant_obj ORDER BY line_sort NULLS LAST, color_name NULLS LAST, size_sort NULLS LAST)
      FROM (
        SELECT
          jsonb_build_object(
            'id', vf.variant_id,
            'line_id', vf.line_id,
            'line_name', vf.line_name,
            'line_slug', vf.line_slug,
            'finish_type', vf.finish_type,
            'color_id', vf.color_id,
            'color_name', vf.color_name,
            'color_slug', vf.color_slug,
            'color_hex', vf.color_hex,
            'color_code', vf.color_code,
            'size_id', vf.size_id,
            'size_name', vf.size_name,
            'size_numeric', vf.size_numeric,
            'size_unit', vf.size_unit,
            'finish', vf.finish,
            'sku', vf.sku,
            'barcode', vf.barcode,
            'image_url', vf.image_url,
            'inventory_policy', vf.inventory_policy,
            'presentations', COALESCE((
              SELECT jsonb_agg(jsonb_build_object(
                'id', pf.id,
                'name', pf.name,
                'presentation_type', pf.presentation_type,
                'base_unit', pf.base_unit,
                'contained_quantity', pf.contained_quantity,
                'contained_unit', pf.contained_unit,
                'contains_presentation_id', pf.contains_presentation_id,
                'contains_quantity', pf.contains_quantity,
                'base_units_total', pf.base_units_total,
                'base_price', pf.base_price,
                'compare_at_price', pf.compare_at_price,
                'sku', pf.sku,
                'barcode', pf.barcode,
                'minimum_order_quantity', pf.minimum_order_quantity,
                'quantity_step', pf.quantity_step,
                'maximum_order_quantity', pf.maximum_order_quantity,
                'inventory_policy', pf.inventory_policy,
                'available_quantity', pf.available_quantity,
                'in_stock', pf.available_quantity >= pf.minimum_order_quantity,
                'tiers', COALESCE(pf.tiers, '[]'::jsonb)
              ) ORDER BY pf.sort_order, pf.base_units_total)
              FROM presentations_full pf
              WHERE pf.variant_id = vf.variant_id
            ), '[]'::jsonb)
          ) AS variant_obj,
          vf.line_sort, vf.color_name, vf.size_sort
        FROM variants_full vf
      ) v
    ), '[]'::jsonb),
    'images', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', img.id, 'image_url', img.image_url, 'image_type', img.image_type,
        'alt_text', img.alt_text, 'variant_id', img.variant_id,
        'line_id', img.line_id, 'color_id', img.color_id, 'sort_order', img.sort_order
      ) ORDER BY img.sort_order, img.created_at)
      FROM public.catalog_product_images img
      WHERE img.product_id = v_product_id AND img.active = true
    ), '[]'::jsonb),
    'attributes', COALESCE((
      SELECT jsonb_agg(DISTINCT jsonb_build_object(
        'name', a.name, 'value', av.value, 'unit', av.unit
      ))
      FROM public.catalog_variant_attribute_values vav
      JOIN public.catalog_attribute_values av ON av.id = vav.attribute_value_id
      JOIN public.catalog_attributes a       ON a.id = av.attribute_id
      WHERE vav.variant_id IN (SELECT variant_id FROM variants_full)
        AND a.active = true AND av.active = true
    ), '[]'::jsonb),
    'related', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'relation_type', r.relation_type,
        'product_id',    rp.id,
        'name',          rp.name,
        'slug',          rp.slug,
        'image_url',     rp.main_image_url,
        'min_price',     (
          SELECT min(sp.base_price)
          FROM public.catalog_variants rv
          JOIN public.catalog_sale_presentations sp ON sp.variant_id = rv.id
          WHERE rv.product_id = rp.id AND rv.active = true AND sp.active = true
        )
      ) ORDER BY r.sort_order)
      FROM public.catalog_product_relations r
      JOIN public.catalog_products rp ON rp.id = r.related_product_id
      WHERE r.product_id = v_product_id AND rp.active = true
    ), '[]'::jsonb)
  ) INTO v_result;

  RETURN v_result;
END;
$function$;

-- catalog_list_cards(text,text,text[],text[],text[],text[],uuid[],text,numeric,numeric,boolean,text,text,integer,integer)
CREATE OR REPLACE FUNCTION public.catalog_list_cards(p_category_slug text DEFAULT NULL::text, p_collection_slug text DEFAULT NULL::text, p_brand_slugs text[] DEFAULT NULL::text[], p_line_slugs text[] DEFAULT NULL::text[], p_color_family_slugs text[] DEFAULT NULL::text[], p_color_slugs text[] DEFAULT NULL::text[], p_size_ids uuid[] DEFAULT NULL::uuid[], p_finish text DEFAULT NULL::text, p_min_price numeric DEFAULT NULL::numeric, p_max_price numeric DEFAULT NULL::numeric, p_in_stock boolean DEFAULT NULL::boolean, p_search text DEFAULT NULL::text, p_sort text DEFAULT 'featured'::text, p_limit integer DEFAULT 24, p_offset integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_result JSONB;
  v_limit  INTEGER := LEAST(GREATEST(COALESCE(p_limit, 24), 1), 100);
  v_offset INTEGER := GREATEST(COALESCE(p_offset, 0), 0);
  v_search TEXT    := NULLIF(btrim(COALESCE(p_search, '')), '');
BEGIN
  WITH RECURSIVE category_scope AS (
    SELECT c.id
    FROM public.catalog_categories c
    WHERE p_category_slug IS NOT NULL
      AND c.slug = p_category_slug
      AND c.active = true
    UNION ALL
    SELECT c.id
    FROM public.catalog_categories c
    JOIN category_scope s ON c.parent_id = s.id
    WHERE p_category_slug IS NOT NULL
      AND c.active = true
  ),
  base AS (
    SELECT
      p.id            AS product_id,
      p.name          AS product_name,
      p.slug          AS product_slug,
      p.short_description,
      p.main_image_url AS product_image_url,
      p.listing_group_mode,
      p.featured,
      (p.new_until IS NOT NULL AND p.new_until >= CURRENT_DATE) AS is_new,
      b.name          AS brand_name,
      b.slug          AS brand_slug,
      l.id            AS line_id,
      l.name          AS line_name,
      l.slug          AS line_slug,
      l.image_url     AS line_image_url,
      v.id            AS variant_id,
      v.color_id,
      v.size_id,
      c.slug          AS color_slug,
      c.exact_name    AS color_name,
      c.hex_value     AS color_hex,
      cf.slug         AS color_family_slug,
      s.name          AS size_name,
      s.sort_order    AS size_sort,
      sp.id           AS sale_presentation_id,
      sp.presentation_type,
      sp.base_price,
      sp.base_units_total,
      CASE
        WHEN v.inventory_policy = 'shared_base_units' THEN
          COALESCE((
            SELECT sum(i.quantity - i.reserved_quantity)
            FROM public.catalog_inventory i
            WHERE i.variant_id = v.id AND i.sale_presentation_id IS NULL
          ), 0) >= sp.base_units_total
        ELSE
          COALESCE((
            SELECT sum(i.quantity - i.reserved_quantity)
            FROM public.catalog_inventory i
            WHERE i.variant_id = v.id AND i.sale_presentation_id = sp.id
          ), 0) >= 1
      END AS sp_in_stock
    FROM public.catalog_products p
    JOIN public.catalog_variants v
      ON v.product_id = p.id AND v.active = true
    JOIN public.catalog_sale_presentations sp
      ON sp.variant_id = v.id AND sp.active = true
    LEFT JOIN public.catalog_brands b          ON b.id = p.brand_id
    LEFT JOIN public.catalog_product_lines l   ON l.id = v.line_id
    LEFT JOIN public.catalog_colors c          ON c.id = v.color_id
    LEFT JOIN public.catalog_color_families cf ON cf.id = c.color_family_id
    LEFT JOIN public.catalog_sizes s           ON s.id = v.size_id
    WHERE p.active = true
      AND (p_category_slug IS NULL OR p.category_id IN (SELECT id FROM category_scope))
      AND (p_brand_slugs IS NULL OR b.slug = ANY(p_brand_slugs))
      AND (p_line_slugs IS NULL OR l.slug = ANY(p_line_slugs))
      AND (p_color_family_slugs IS NULL OR cf.slug = ANY(p_color_family_slugs))
      AND (p_color_slugs IS NULL OR c.slug = ANY(p_color_slugs))
      AND (p_size_ids IS NULL OR v.size_id = ANY(p_size_ids))
      AND (p_finish IS NULL OR v.finish = p_finish)
      AND (p_collection_slug IS NULL OR p.id IN (
        SELECT cp.product_id
        FROM public.catalog_collection_products cp
        JOIN public.catalog_collections col ON col.id = cp.collection_id
        WHERE col.slug = p_collection_slug
          AND col.active = true
          AND (col.start_date IS NULL OR col.start_date <= NOW())
          AND (col.end_date IS NULL OR col.end_date >= NOW())
      ))
      AND (
        v_search IS NULL
        OR (SELECT bool_and(
              public.catalog_normalize_text(
                p.name || ' ' || coalesce(b.name,'') || ' ' || coalesce(l.name,'') || ' ' ||
                coalesce(c.exact_name,'') || ' ' || coalesce(cf.name,'') || ' ' ||
                coalesce(s.name,'') || ' ' || coalesce(sp.name,'') || ' ' ||
                coalesce(v.sku,'') || ' ' || coalesce(v.barcode,'') || ' ' ||
                coalesce(sp.sku,'') || ' ' || coalesce(sp.barcode,'')
              ) LIKE '%' || token || '%')
            FROM unnest(string_to_array(public.catalog_normalize_text(v_search), ' ')) AS token)
        OR EXISTS (
          SELECT 1
          FROM public.catalog_search_aliases a
          WHERE a.active = true
            AND position(a.normalized_term in public.catalog_normalize_text(v_search)) > 0
            AND (
              (a.target_type = 'category' AND p.category_id = a.target_id)
              OR (a.target_type = 'brand'   AND p.brand_id = a.target_id)
              OR (a.target_type = 'line'    AND v.line_id = a.target_id)
              OR (a.target_type = 'color'   AND v.color_id = a.target_id)
              OR (a.target_type = 'size'    AND v.size_id = a.target_id)
              OR (a.target_type = 'product' AND p.id = a.target_id)
            )
        )
      )
  ),
  keyed AS (
    SELECT
      CASE
        WHEN listing_group_mode = 'line' AND line_id IS NOT NULL
          THEN product_id::text || ':' || line_id::text
        ELSE product_id::text
      END AS group_key,
      *
    FROM base
  ),
  group_sizes AS (
    SELECT group_key,
           jsonb_agg(jsonb_build_object('id', size_id, 'name', size_name) ORDER BY size_sort, size_name) AS sizes
    FROM (
      SELECT DISTINCT group_key, size_id, size_name, size_sort
      FROM keyed WHERE size_id IS NOT NULL
    ) d
    GROUP BY group_key
  ),
  group_colors AS (
    SELECT group_key,
           jsonb_agg(jsonb_build_object('slug', color_slug, 'name', color_name, 'hex', color_hex) ORDER BY color_name) AS colors
    FROM (
      SELECT DISTINCT group_key, color_slug, color_name, color_hex
      FROM keyed WHERE color_id IS NOT NULL
    ) d
    GROUP BY group_key
  ),
  group_presentations AS (
    SELECT group_key,
           jsonb_agg(presentation_type ORDER BY presentation_type) AS presentation_types
    FROM (SELECT DISTINCT group_key, presentation_type FROM keyed) d
    GROUP BY group_key
  ),
  grouped AS (
    SELECT
      group_key,
      product_id,
      product_name,
      product_slug,
      short_description,
      product_image_url,
      listing_group_mode,
      featured,
      is_new,
      brand_name,
      brand_slug,
      (array_agg(CASE WHEN listing_group_mode = 'line' THEN line_id END))[1] AS card_line_id,
      min(CASE WHEN listing_group_mode = 'line' THEN line_name END)      AS card_line_name,
      min(CASE WHEN listing_group_mode = 'line' THEN line_slug END)      AS card_line_slug,
      min(CASE WHEN listing_group_mode = 'line' THEN line_image_url END) AS card_line_image_url,
      min(base_price)                                AS min_price,
      count(DISTINCT color_id) FILTER (WHERE color_id IS NOT NULL) AS color_count,
      count(DISTINCT line_id)   FILTER (WHERE line_id IS NOT NULL)  AS line_count,
      count(DISTINCT variant_id)                     AS variant_count,
      count(DISTINCT sale_presentation_id)           AS presentation_count,
      bool_or(sp_in_stock)                           AS in_stock
    FROM keyed
    GROUP BY
      group_key, product_id, product_name, product_slug, short_description,
      product_image_url, listing_group_mode, featured, is_new, brand_name, brand_slug
  ),
  final AS (
    SELECT
      g.*,
      COALESCE(gs.sizes, '[]'::jsonb)               AS sizes,
      COALESCE(gc.colors, '[]'::jsonb)              AS colors,
      COALESCE(gp.presentation_types, '[]'::jsonb)  AS presentation_types
    FROM grouped g
    LEFT JOIN group_sizes gs         USING (group_key)
    LEFT JOIN group_colors gc        USING (group_key)
    LEFT JOIN group_presentations gp USING (group_key)
    WHERE (p_min_price IS NULL OR g.min_price >= p_min_price)
      AND (p_max_price IS NULL OR g.min_price <= p_max_price)
      AND (p_in_stock IS NULL OR g.in_stock = p_in_stock)
  ),
  counted AS (SELECT count(*) AS total FROM final)
  SELECT jsonb_build_object(
    'cards', COALESCE((
      SELECT jsonb_agg(card)
      FROM (
        SELECT jsonb_build_object(
          'group_key',          group_key,
          'product_id',         product_id,
          'product_name',       product_name,
          'product_slug',       product_slug,
          'short_description',  short_description,
          'brand_name',         brand_name,
          'brand_slug',         brand_slug,
          'line_id',            card_line_id,
          'line_name',          card_line_name,
          'line_slug',          card_line_slug,
          'image_url',          COALESCE(card_line_image_url, product_image_url),
          'min_price',          min_price,
          'color_count',        color_count,
          'line_count',         line_count,
          'variant_count',      variant_count,
          'presentation_count', presentation_count,
          'sizes',              sizes,
          'colors',             colors,
          'presentation_types', presentation_types,
          'in_stock',           in_stock,
          'featured',           featured,
          'is_new',             is_new
        ) AS card
        FROM final
        ORDER BY
          CASE WHEN p_sort = 'featured'   THEN featured END DESC NULLS LAST,
          CASE WHEN p_sort = 'featured'   THEN is_new END DESC NULLS LAST,
          CASE WHEN p_sort = 'price_asc'  THEN min_price END ASC NULLS LAST,
          CASE WHEN p_sort = 'price_desc' THEN min_price END DESC NULLS LAST,
          product_name ASC,
          group_key ASC
        LIMIT v_limit OFFSET v_offset
      ) cards_sub
    ), '[]'::jsonb),
    'total', (SELECT total FROM counted),
    'limit', v_limit,
    'offset', v_offset
  ) INTO v_result;

  RETURN v_result;
END;
$function$;

-- catalog_normalize_text(text)
CREATE OR REPLACE FUNCTION public.catalog_normalize_text(input text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT lower(extensions.unaccent(coalesce(input, '')));
$function$;

-- catalog_prevent_category_cycle()
CREATE OR REPLACE FUNCTION public.catalog_prevent_category_cycle()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  cursor_id UUID := NEW.parent_id;
  depth     INTEGER := 0;
BEGIN
  WHILE cursor_id IS NOT NULL LOOP
    IF cursor_id = NEW.id THEN
      RAISE EXCEPTION 'Category parent_id creates a cycle'
        USING ERRCODE = '22023';
    END IF;
    depth := depth + 1;
    IF depth > 10 THEN
      RAISE EXCEPTION 'Category hierarchy exceeds 10 levels'
        USING ERRCODE = '22023';
    END IF;
    SELECT parent_id INTO cursor_id
      FROM public.catalog_categories
      WHERE id = cursor_id;
  END LOOP;
  RETURN NEW;
END;
$function$;

-- catalog_prevent_presentation_cycle()
CREATE OR REPLACE FUNCTION public.catalog_prevent_presentation_cycle()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  cursor_id UUID := NEW.contains_presentation_id;
  depth     INTEGER := 0;
BEGIN
  WHILE cursor_id IS NOT NULL LOOP
    IF cursor_id = NEW.id THEN
      RAISE EXCEPTION 'Presentation cannot contain itself (cycle detected)'
        USING ERRCODE = '22023';
    END IF;
    depth := depth + 1;
    IF depth > 5 THEN
      RAISE EXCEPTION 'Presentation nesting exceeds 5 levels'
        USING ERRCODE = '22023';
    END IF;
    SELECT contains_presentation_id INTO cursor_id
      FROM public.catalog_sale_presentations
      WHERE id = cursor_id;
  END LOOP;
  RETURN NEW;
END;
$function$;

-- catalog_resolve_price(uuid,integer)
CREATE OR REPLACE FUNCTION public.catalog_resolve_price(p_sale_presentation_id uuid, p_quantity integer)
 RETURNS TABLE(unit_price numeric, tier_label text, tier_minimum integer, subtotal numeric, next_tier_minimum integer, next_tier_quantity_missing integer, next_tier_price numeric)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_base_price NUMERIC;
  v_active     BOOLEAN;
BEGIN
  IF p_quantity IS NULL OR p_quantity < 1 THEN
    RAISE EXCEPTION 'Quantity must be at least 1' USING ERRCODE = '22023';
  END IF;

  SELECT sp.base_price, sp.active INTO v_base_price, v_active
    FROM public.catalog_sale_presentations sp
    WHERE sp.id = p_sale_presentation_id;

  IF NOT FOUND OR NOT v_active THEN
    RAISE EXCEPTION 'Sale presentation is unavailable' USING ERRCODE = '22023';
  END IF;

  SELECT t.price_per_presentation, t.label, t.minimum_quantity
    INTO unit_price, tier_label, tier_minimum
    FROM public.catalog_price_tiers t
    WHERE t.sale_presentation_id = p_sale_presentation_id
      AND t.active = true
      AND t.minimum_quantity <= p_quantity
    ORDER BY t.minimum_quantity DESC
    LIMIT 1;

  unit_price := COALESCE(unit_price, v_base_price);

  SELECT t.minimum_quantity, t.price_per_presentation
    INTO next_tier_minimum, next_tier_price
    FROM public.catalog_price_tiers t
    WHERE t.sale_presentation_id = p_sale_presentation_id
      AND t.active = true
      AND t.minimum_quantity > p_quantity
      AND t.price_per_presentation < unit_price
    ORDER BY t.minimum_quantity ASC
    LIMIT 1;

  subtotal := round(unit_price * p_quantity, 2);
  next_tier_quantity_missing :=
    CASE WHEN next_tier_minimum IS NOT NULL
      THEN next_tier_minimum - p_quantity
      ELSE NULL
    END;

  RETURN NEXT;
END;
$function$;

-- catalog_search(text,integer)
CREATE OR REPLACE FUNCTION public.catalog_search(p_query text, p_limit integer DEFAULT 20)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT public.catalog_list_cards(
    p_search := p_query,
    p_limit  := p_limit,
    p_offset := 0
  );
$function$;

-- catalog_set_updated_at()
CREATE OR REPLACE FUNCTION public.catalog_set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$function$;

-- catalog_validate_cart(jsonb)
CREATE OR REPLACE FUNCTION public.catalog_validate_cart(p_items jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  item         JSONB;
  v_index      INTEGER := 0;
  v_variant_id UUID;
  v_pres_id    UUID;
  v_qty        INTEGER;
  v_variant    RECORD;
  v_pres       RECORD;
  v_unit_price NUMERIC;
  v_tier_label TEXT;
  v_available  NUMERIC;
  v_in_stock   BOOLEAN;
  v_lines      JSONB := '[]'::JSONB;
  v_issues     JSONB := '[]'::JSONB;
  v_total      NUMERIC := 0;
BEGIN
  IF p_items IS NULL
     OR jsonb_typeof(p_items) <> 'array'
     OR jsonb_array_length(p_items) NOT BETWEEN 1 AND 50 THEN
    RAISE EXCEPTION 'Invalid cart items' USING ERRCODE = '22023';
  END IF;

  FOR item IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    v_index := v_index + 1;

    IF jsonb_typeof(item) <> 'object'
       OR COALESCE(item->>'variant_id', '') !~ '^[0-9a-fA-F-]{36}$'
       OR COALESCE(item->>'sale_presentation_id', '') !~ '^[0-9a-fA-F-]{36}$'
       OR COALESCE(item->>'quantity', '') !~ '^[1-9][0-9]{0,4}$' THEN
      v_issues := v_issues || jsonb_build_array(jsonb_build_object(
        'line', v_index, 'code', 'invalid_line',
        'message', 'Línea de carrito inválida'));
      CONTINUE;
    END IF;

    v_variant_id := (item->>'variant_id')::UUID;
    v_pres_id    := (item->>'sale_presentation_id')::UUID;
    v_qty        := (item->>'quantity')::INTEGER;

    SELECT
      v.id, v.inventory_policy AS variant_policy, v.image_url AS variant_image, v.sku AS variant_sku,
      p.id AS product_id, p.name AS product_name, p.main_image_url AS product_image,
      b.name AS brand_name,
      l.name AS line_name,
      c.exact_name AS color_name,
      s.name AS size_name
    INTO v_variant
    FROM public.catalog_variants v
    JOIN public.catalog_products p ON p.id = v.product_id
    LEFT JOIN public.catalog_brands b        ON b.id = p.brand_id
    LEFT JOIN public.catalog_product_lines l ON l.id = v.line_id
    LEFT JOIN public.catalog_colors c        ON c.id = v.color_id
    LEFT JOIN public.catalog_sizes s         ON s.id = v.size_id
    WHERE v.id = v_variant_id AND v.active = true AND p.active = true;

    IF NOT FOUND THEN
      v_issues := v_issues || jsonb_build_array(jsonb_build_object(
        'line', v_index, 'code', 'unavailable',
        'message', 'La variante ya no está disponible'));
      CONTINUE;
    END IF;

    SELECT sp.* INTO v_pres
    FROM public.catalog_sale_presentations sp
    WHERE sp.id = v_pres_id
      AND sp.variant_id = v_variant_id
      AND sp.active = true;

    IF NOT FOUND THEN
      v_issues := v_issues || jsonb_build_array(jsonb_build_object(
        'line', v_index, 'code', 'unavailable',
        'message', 'La presentación ya no está disponible'));
      CONTINUE;
    END IF;

    IF v_qty < v_pres.minimum_order_quantity THEN
      v_issues := v_issues || jsonb_build_array(jsonb_build_object(
        'line', v_index, 'code', 'min_quantity',
        'message', format('La cantidad mínima es %s', v_pres.minimum_order_quantity)));
      CONTINUE;
    END IF;

    IF v_pres.maximum_order_quantity IS NOT NULL AND v_qty > v_pres.maximum_order_quantity THEN
      v_issues := v_issues || jsonb_build_array(jsonb_build_object(
        'line', v_index, 'code', 'max_quantity',
        'message', format('La cantidad máxima es %s', v_pres.maximum_order_quantity)));
      CONTINUE;
    END IF;

    IF v_pres.quantity_step > 1
       AND (v_qty - v_pres.minimum_order_quantity) % v_pres.quantity_step <> 0 THEN
      v_issues := v_issues || jsonb_build_array(jsonb_build_object(
        'line', v_index, 'code', 'quantity_step',
        'message', format('La cantidad debe avanzar de %s en %s desde el mínimo', v_pres.quantity_step, v_pres.quantity_step)));
      CONTINUE;
    END IF;

    -- Precio canónico (mismo algoritmo que catalog_resolve_price)
    SELECT t.price_per_presentation, t.label
      INTO v_unit_price, v_tier_label
    FROM public.catalog_price_tiers t
    WHERE t.sale_presentation_id = v_pres.id
      AND t.active = true
      AND t.minimum_quantity <= v_qty
    ORDER BY t.minimum_quantity DESC
    LIMIT 1;
    v_unit_price := COALESCE(v_unit_price, v_pres.base_price);

    -- Disponibilidad según política efectiva
    IF COALESCE(v_pres.inventory_policy, v_variant.variant_policy) = 'shared_base_units' THEN
      SELECT COALESCE(sum(i.quantity - i.reserved_quantity), 0)
        INTO v_available
      FROM public.catalog_inventory i
      WHERE i.variant_id = v_variant_id AND i.sale_presentation_id IS NULL;
      v_in_stock := v_available >= (v_qty * v_pres.base_units_total);
    ELSE
      SELECT COALESCE(sum(i.quantity - i.reserved_quantity), 0)
        INTO v_available
      FROM public.catalog_inventory i
      WHERE i.variant_id = v_variant_id AND i.sale_presentation_id = v_pres.id;
      v_in_stock := v_available >= v_qty;
    END IF;

    IF NOT v_in_stock THEN
      v_issues := v_issues || jsonb_build_array(jsonb_build_object(
        'line', v_index, 'code', 'out_of_stock',
        'message', format('Existencia insuficiente para "%s %s"', v_variant.product_name, v_pres.name)));
      CONTINUE;
    END IF;

    v_total := v_total + round(v_unit_price * v_qty, 2);
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'schema', 2,
      'variant_id', v_variant_id,
      'sale_presentation_id', v_pres.id,
      'product_id', v_variant.product_id,
      'nombre', v_variant.product_name,
      'marca', v_variant.brand_name,
      'gama', v_variant.line_name,
      'color', v_variant.color_name,
      'medida', v_variant.size_name,
      'presentacion', v_pres.name,
      'presentation_type', v_pres.presentation_type,
      'contenido_presentacion', v_pres.base_units_total,
      'unidad_base', v_pres.base_unit,
      'cantidad', v_qty,
      'precio', v_unit_price,
      'precio_base', v_pres.base_price,
      'nivel_precio', v_tier_label,
      'contenido_total', v_pres.base_units_total * v_qty,
      'sku', COALESCE(v_pres.sku, v_variant.variant_sku),
      'imagen_url', COALESCE(v_variant.variant_image, v_variant.product_image),
      'subtotal', round(v_unit_price * v_qty, 2)
    ));
  END LOOP;

  RETURN jsonb_build_object(
    'valid', jsonb_array_length(v_issues) = 0,
    'issues', v_issues,
    'lines', v_lines,
    'total', round(v_total, 2)
  );
END;
$function$;

-- check_email_exists(text)
CREATE OR REPLACE FUNCTION public.check_email_exists(p_email text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NOT public.has_role(ARRAY['admin']) THEN
    RAISE EXCEPTION 'admin role required'
      USING ERRCODE = '42501';
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM auth.users
    WHERE LOWER(email) = LOWER(BTRIM(p_email))
  );
END;
$function$;

-- check_order_rate_limit()
CREATE OR REPLACE FUNCTION public.check_order_rate_limit()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  pedidos_recientes INT;
  max_pedidos CONSTANT INT := 10;          -- máx pedidos por ventana
  ventana CONSTANT INTERVAL := '30 minutes';
BEGIN
  -- Contar pedidos del mismo teléfono en la ventana
  SELECT COUNT(*)
    INTO pedidos_recientes
    FROM public.pedidos
   WHERE cliente_telefono = NEW.cliente_telefono
     AND created_at > (NOW() - ventana);

  IF pedidos_recientes >= max_pedidos THEN
    RAISE EXCEPTION 'Rate limit excedido: demasiados pedidos en poco tiempo.'
      USING ERRCODE = 'P0001';
  END IF;

  -- Validar longitud de campos para prevenir abuso
  IF LENGTH(NEW.cliente_nombre) > 100 THEN
    RAISE EXCEPTION 'Nombre demasiado largo (máx 100 caracteres).'
      USING ERRCODE = 'P0002';
  END IF;

  IF NEW.direccion IS NOT NULL AND LENGTH(NEW.direccion) > 500 THEN
    RAISE EXCEPTION 'Dirección demasiada larga (máx 500 caracteres).'
      USING ERRCODE = 'P0003';
  END IF;

  IF LENGTH(NEW.cliente_telefono) > 15 THEN
    RAISE EXCEPTION 'Teléfono inválido.'
      USING ERRCODE = 'P0004';
  END IF;

  -- Validar que el total no sea negativo
  IF NEW.total < 0 THEN
    RAISE EXCEPTION 'Total inválido.'
      USING ERRCODE = 'P0005';
  END IF;

  -- Validar que detalles_json no esté vacío
  IF NEW.detalles_json IS NULL OR jsonb_array_length(NEW.detalles_json) = 0 THEN
    RAISE EXCEPTION 'El pedido debe tener al menos un producto.'
      USING ERRCODE = 'P0006';
  END IF;

  -- Limitar cantidad de items por pedido
  IF jsonb_array_length(NEW.detalles_json) > 50 THEN
    RAISE EXCEPTION 'Demasiados productos en un solo pedido (máx 50).'
      USING ERRCODE = 'P0007';
  END IF;

  RETURN NEW;
END;
$function$;

-- generar_folio()
CREATE OR REPLACE FUNCTION public.generar_folio()
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
  nuevo_folio TEXT;
  existe      BOOLEAN;
BEGIN
  LOOP
    -- FP- + número aleatorio 1000-9999
    nuevo_folio := 'FP-' || (1000 + floor(random() * 9000))::INT;
    SELECT EXISTS (
      SELECT 1 FROM public.pedidos WHERE folio = nuevo_folio
    ) INTO existe;
    EXIT WHEN NOT existe;
  END LOOP;
  RETURN nuevo_folio;
END;
$function$;

-- get_invite_by_token(uuid)
CREATE OR REPLACE FUNCTION public.get_invite_by_token(p_token uuid)
 RETURNS TABLE(email text, role text, expires_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT email, role, expires_at
  FROM public.profiles_pending
  WHERE token = p_token
    AND expires_at > NOW();
$function$;

-- handle_new_user()
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  pending_role    TEXT;
  pending_expired BOOLEAN;
BEGIN
  SELECT role, (expires_at < NOW())
    INTO pending_role, pending_expired
    FROM public.profiles_pending
    WHERE email = NEW.email;

  IF pending_role IS NOT NULL THEN
    DELETE FROM public.profiles_pending WHERE email = NEW.email;
    IF pending_expired THEN
      pending_role := NULL;
    END IF;
  END IF;

  INSERT INTO public.profiles (id, email, nombre, role)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'nombre',
    COALESCE(
      pending_role,
      CASE WHEN EXISTS (SELECT 1 FROM public.admins WHERE user_id = NEW.id)
           THEN 'admin' ELSE 'viewer' END
    )
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$function$;

-- has_role(text[])
CREATE OR REPLACE FUNCTION public.has_role(required_roles text[])
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = ANY(required_roles)
      AND activo = true
  );
$function$;

-- normalize_public_pedido()
CREATE OR REPLACE FUNCTION public.normalize_public_pedido()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  NEW.folio := 'FP-' || upper(substr(replace(gen_random_uuid()::TEXT, '-', ''), 1, 10));
  NEW.estado := 'Por Surtir';
  NEW.notificado_estado := NULL;
  NEW.fecha_envio := NULL;
  NEW.fecha_cancelado := NULL;
  NEW.pago_estado := 'pendiente';
  NEW.metodo_pago := NULL;
  NEW.pago_fecha := NULL;
  NEW.pago_notas := NULL;
  NEW.created_at := NOW();
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$function$;

-- set_updated_at()
CREATE OR REPLACE FUNCTION public.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$function$;

-- update_profile_timestamp()
CREATE OR REPLACE FUNCTION public.update_profile_timestamp()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$function$;

-- validate_pedido_update()
CREATE OR REPLACE FUNCTION public.validate_pedido_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.folio IS DISTINCT FROM OLD.folio
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Order identifiers cannot be changed'
      USING ERRCODE = '42501';
  END IF;

  IF public.has_role(ARRAY['empleado']) AND (
    NEW.cliente_nombre IS DISTINCT FROM OLD.cliente_nombre
    OR NEW.cliente_telefono IS DISTINCT FROM OLD.cliente_telefono
    OR NEW.tipo_entrega IS DISTINCT FROM OLD.tipo_entrega
    OR NEW.direccion IS DISTINCT FROM OLD.direccion
    OR NEW.pago_estado IS DISTINCT FROM OLD.pago_estado
    OR NEW.metodo_pago IS DISTINCT FROM OLD.metodo_pago
    OR NEW.pago_fecha IS DISTINCT FROM OLD.pago_fecha
    OR NEW.pago_notas IS DISTINCT FROM OLD.pago_notas
    OR NEW.estado = 'Cancelado'
  ) THEN
    RAISE EXCEPTION 'Employee role cannot change customer, payment, or cancellation data'
      USING ERRCODE = '42501';
  END IF;

  NEW.updated_at := NOW();
  RETURN NEW;
END;
$function$;


-- -----------------------------------------------------------------------------
-- Tablas
-- -----------------------------------------------------------------------------
create table public.admins (
  user_id uuid not null
);
comment on table public.admins is 'Legacy admin compatibility allowlist. RLS denies client access; roles live in public.profiles.';

create table public.catalog_attribute_values (
  id uuid default gen_random_uuid() not null,
  attribute_id uuid not null,
  value text not null,
  numeric_value numeric(14,3),
  unit text,
  sort_order integer default 0 not null,
  active boolean default true not null
);

create table public.catalog_attributes (
  id uuid default gen_random_uuid() not null,
  name text not null,
  slug text not null,
  data_type text default 'text'::text not null,
  filterable boolean default true not null,
  variant_level boolean default true not null,
  active boolean default true not null,
  sort_order integer default 0 not null
);

create table public.catalog_brands (
  id uuid default gen_random_uuid() not null,
  name text not null,
  slug text not null,
  logo_url text,
  description text,
  sort_order integer default 0 not null,
  active boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.catalog_categories (
  id uuid default gen_random_uuid() not null,
  name text not null,
  slug text not null,
  parent_id uuid,
  description text,
  image_url text,
  icon text,
  sort_order integer default 0 not null,
  active boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.catalog_collection_products (
  collection_id uuid not null,
  product_id uuid not null,
  sort_order integer default 0 not null
);

create table public.catalog_collections (
  id uuid default gen_random_uuid() not null,
  name text not null,
  slug text not null,
  description text,
  collection_type text default 'editorial'::text not null,
  image_url text,
  start_date timestamp with time zone,
  end_date timestamp with time zone,
  sort_order integer default 0 not null,
  active boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.catalog_color_families (
  id uuid default gen_random_uuid() not null,
  name text not null,
  slug text not null,
  sort_order integer default 0 not null,
  active boolean default true not null
);

create table public.catalog_colors (
  id uuid default gen_random_uuid() not null,
  color_family_id uuid not null,
  exact_name text not null,
  slug text not null,
  hex_value text,
  swatch_image_url text,
  internal_code text,
  active boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.catalog_inventory (
  id uuid default gen_random_uuid() not null,
  variant_id uuid not null,
  sale_presentation_id uuid,
  location_id uuid not null,
  quantity numeric(14,3) default 0 not null,
  reserved_quantity numeric(14,3) default 0 not null,
  updated_at timestamp with time zone default now() not null,
  low_stock_threshold numeric(14,3) default 5 not null
);

create table public.catalog_line_colors (
  id uuid default gen_random_uuid() not null,
  line_id uuid not null,
  color_id uuid not null,
  commercial_name text,
  manufacturer_code text,
  image_url text,
  sort_order integer default 0 not null,
  active boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.catalog_locations (
  id uuid default gen_random_uuid() not null,
  name text not null,
  slug text not null,
  active boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.catalog_price_tiers (
  id uuid default gen_random_uuid() not null,
  sale_presentation_id uuid not null,
  minimum_quantity integer not null,
  maximum_quantity integer,
  price_per_presentation numeric(12,2) not null,
  label text,
  active boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  quantity_range int4range generated always as (int4range(minimum_quantity, COALESCE((maximum_quantity + 1), 2147483647), '[)'::text)) stored
);

create table public.catalog_product_images (
  id uuid default gen_random_uuid() not null,
  product_id uuid not null,
  variant_id uuid,
  line_id uuid,
  color_id uuid,
  image_url text not null,
  image_type text default 'galeria'::text not null,
  alt_text text,
  sort_order integer default 0 not null,
  active boolean default true not null,
  created_at timestamp with time zone default now() not null
);

create table public.catalog_product_lines (
  id uuid default gen_random_uuid() not null,
  brand_id uuid not null,
  name text not null,
  slug text not null,
  description text,
  image_url text,
  finish_type text,
  sort_order integer default 0 not null,
  active boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.catalog_product_relations (
  product_id uuid not null,
  related_product_id uuid not null,
  relation_type text not null,
  sort_order integer default 0 not null
);

create table public.catalog_products (
  id uuid default gen_random_uuid() not null,
  category_id uuid not null,
  brand_id uuid,
  name text not null,
  slug text not null,
  short_description text,
  description text,
  main_image_url text,
  listing_group_mode text default 'product'::text not null,
  active boolean default true not null,
  featured boolean default false not null,
  new_until date,
  seo_title text,
  seo_description text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  search_tsv tsvector generated always as (to_tsvector('spanish'::regconfig, ((((COALESCE(name, ''::text) || ' '::text) || COALESCE(short_description, ''::text)) || ' '::text) || COALESCE(description, ''::text)))) stored
);

create table public.catalog_sale_presentations (
  id uuid default gen_random_uuid() not null,
  variant_id uuid not null,
  name text not null,
  presentation_type text not null,
  base_unit text default 'pieza'::text not null,
  contained_quantity numeric(14,3),
  contained_unit text,
  contains_presentation_id uuid,
  contains_quantity numeric(14,3),
  base_units_total numeric(14,3) not null,
  base_price numeric(12,2) not null,
  compare_at_price numeric(12,2),
  sku text,
  barcode text,
  minimum_order_quantity integer default 1 not null,
  quantity_step integer default 1 not null,
  maximum_order_quantity integer,
  inventory_policy text,
  sort_order integer default 0 not null,
  active boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.catalog_search_aliases (
  id uuid default gen_random_uuid() not null,
  term text not null,
  normalized_term text not null,
  target_type text not null,
  target_id uuid,
  active boolean default true not null
);

create table public.catalog_sizes (
  id uuid default gen_random_uuid() not null,
  name text not null,
  numeric_value numeric(12,3),
  unit text default 'otro'::text not null,
  sort_order integer default 0 not null,
  active boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.catalog_variant_attribute_values (
  variant_id uuid not null,
  attribute_value_id uuid not null
);

create table public.catalog_variants (
  id uuid default gen_random_uuid() not null,
  product_id uuid not null,
  line_id uuid,
  color_id uuid,
  size_id uuid,
  finish text,
  sku text,
  barcode text,
  image_url text,
  inventory_policy text default 'shared_base_units'::text not null,
  active boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.configuracion (
  clave text not null,
  valor jsonb default '{}'::jsonb not null
);

create table public.pedidos (
  id uuid default gen_random_uuid() not null,
  folio text default generar_folio() not null,
  cliente_nombre text not null,
  cliente_telefono text not null,
  tipo_entrega text default 'tienda'::text not null,
  direccion text,
  total numeric(10,2) not null,
  estado text default 'Por Surtir'::text not null,
  detalles_json jsonb default '[]'::jsonb not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  notificado_estado text,
  fecha_envio timestamp with time zone,
  fecha_cancelado timestamp with time zone,
  pago_estado text default 'pendiente'::text not null,
  metodo_pago text,
  pago_fecha timestamp with time zone,
  pago_notas text,
  idempotency_key uuid
);

create table public.profiles (
  id uuid not null,
  email text,
  nombre text,
  role text default 'viewer'::text not null,
  activo boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);

create table public.profiles_pending (
  email text not null,
  role text not null,
  invited_by uuid,
  invited_at timestamp with time zone default now(),
  token uuid default gen_random_uuid() not null,
  expires_at timestamp with time zone default (now() + '7 days'::interval) not null
);

-- -----------------------------------------------------------------------------
-- Constraints (PK, UNIQUE, CHECK, EXCLUDE; después FOREIGN KEY)
-- -----------------------------------------------------------------------------
alter table public.admins add constraint admins_pkey PRIMARY KEY (user_id);
alter table public.catalog_attribute_values add constraint catalog_attribute_values_pkey PRIMARY KEY (id);
alter table public.catalog_attribute_values add constraint catalog_attribute_values_unique UNIQUE (attribute_id, value);
alter table public.catalog_attributes add constraint catalog_attributes_pkey PRIMARY KEY (id);
alter table public.catalog_attributes add constraint catalog_attributes_slug_key UNIQUE (slug);
alter table public.catalog_attributes add constraint catalog_attributes_data_type CHECK (data_type = ANY (ARRAY['text'::text, 'number'::text, 'boolean'::text]));
alter table public.catalog_attributes add constraint catalog_attributes_slug_format CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'::text);
alter table public.catalog_brands add constraint catalog_brands_pkey PRIMARY KEY (id);
alter table public.catalog_brands add constraint catalog_brands_slug_key UNIQUE (slug);
alter table public.catalog_brands add constraint catalog_brands_slug_format CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'::text);
alter table public.catalog_categories add constraint catalog_categories_pkey PRIMARY KEY (id);
alter table public.catalog_categories add constraint catalog_categories_slug_key UNIQUE (slug);
alter table public.catalog_categories add constraint catalog_categories_no_self_parent CHECK (parent_id IS DISTINCT FROM id);
alter table public.catalog_categories add constraint catalog_categories_slug_format CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'::text);
alter table public.catalog_collection_products add constraint catalog_collection_products_pk PRIMARY KEY (collection_id, product_id);
alter table public.catalog_collections add constraint catalog_collections_pkey PRIMARY KEY (id);
alter table public.catalog_collections add constraint catalog_collections_slug_key UNIQUE (slug);
alter table public.catalog_collections add constraint catalog_collections_dates CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date);
alter table public.catalog_collections add constraint catalog_collections_slug_format CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'::text);
alter table public.catalog_color_families add constraint catalog_color_families_pkey PRIMARY KEY (id);
alter table public.catalog_color_families add constraint catalog_color_families_slug_key UNIQUE (slug);
alter table public.catalog_color_families add constraint catalog_color_families_slug_format CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'::text);
alter table public.catalog_colors add constraint catalog_colors_pkey PRIMARY KEY (id);
alter table public.catalog_colors add constraint catalog_colors_slug_key UNIQUE (slug);
alter table public.catalog_colors add constraint catalog_colors_hex_format CHECK (hex_value IS NULL OR hex_value ~ '^#[0-9A-Fa-f]{6}$'::text);
alter table public.catalog_colors add constraint catalog_colors_slug_format CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'::text);
alter table public.catalog_inventory add constraint catalog_inventory_pkey PRIMARY KEY (id);
alter table public.catalog_inventory add constraint catalog_inventory_unique UNIQUE NULLS NOT DISTINCT (variant_id, sale_presentation_id, location_id);
alter table public.catalog_inventory add constraint catalog_inventory_low_stock_threshold_check CHECK (low_stock_threshold >= 0::numeric);
alter table public.catalog_inventory add constraint catalog_inventory_quantity CHECK (quantity >= 0::numeric);
alter table public.catalog_inventory add constraint catalog_inventory_reserved CHECK (reserved_quantity >= 0::numeric);
alter table public.catalog_inventory add constraint catalog_inventory_reserved_lte CHECK (reserved_quantity <= quantity);
alter table public.catalog_line_colors add constraint catalog_line_colors_pkey PRIMARY KEY (id);
alter table public.catalog_line_colors add constraint catalog_line_colors_unique UNIQUE (line_id, color_id);
alter table public.catalog_locations add constraint catalog_locations_pkey PRIMARY KEY (id);
alter table public.catalog_locations add constraint catalog_locations_slug_key UNIQUE (slug);
alter table public.catalog_locations add constraint catalog_locations_slug_format CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'::text);
alter table public.catalog_price_tiers add constraint catalog_price_tiers_pkey PRIMARY KEY (id);
alter table public.catalog_price_tiers add constraint catalog_price_tiers_no_overlap EXCLUDE USING gist (sale_presentation_id WITH =, quantity_range WITH &&) WHERE (active = true);
alter table public.catalog_price_tiers add constraint catalog_price_tiers_max CHECK (maximum_quantity IS NULL OR maximum_quantity >= minimum_quantity);
alter table public.catalog_price_tiers add constraint catalog_price_tiers_min CHECK (minimum_quantity >= 1);
alter table public.catalog_price_tiers add constraint catalog_price_tiers_price CHECK (price_per_presentation >= 0::numeric);
alter table public.catalog_product_images add constraint catalog_product_images_pkey PRIMARY KEY (id);
alter table public.catalog_product_images add constraint catalog_product_images_type CHECK (image_type = ANY (ARRAY['principal'::text, 'galeria'::text, 'medidas'::text, 'uso'::text, 'muestra_color'::text, 'empaque'::text]));
alter table public.catalog_product_lines add constraint catalog_product_lines_pkey PRIMARY KEY (id);
alter table public.catalog_product_lines add constraint catalog_product_lines_slug_key UNIQUE (slug);
alter table public.catalog_product_lines add constraint catalog_product_lines_slug_format CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'::text);
alter table public.catalog_product_relations add constraint catalog_product_relations_pk PRIMARY KEY (product_id, related_product_id, relation_type);
alter table public.catalog_product_relations add constraint catalog_product_relations_no_self CHECK (product_id <> related_product_id);
alter table public.catalog_product_relations add constraint catalog_product_relations_type CHECK (relation_type = ANY (ARRAY['complement'::text, 'alternative'::text, 'accessory'::text, 'similar'::text]));
alter table public.catalog_products add constraint catalog_products_pkey PRIMARY KEY (id);
alter table public.catalog_products add constraint catalog_products_slug_key UNIQUE (slug);
alter table public.catalog_products add constraint catalog_products_group_mode CHECK (listing_group_mode = ANY (ARRAY['product'::text, 'line'::text]));
alter table public.catalog_products add constraint catalog_products_slug_format CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'::text);
alter table public.catalog_sale_presentations add constraint catalog_sale_presentations_pkey PRIMARY KEY (id);
alter table public.catalog_sale_presentations add constraint catalog_sale_presentations_unique_name UNIQUE (variant_id, name);
alter table public.catalog_sale_presentations add constraint catalog_sale_presentations_base_price CHECK (base_price >= 0::numeric);
alter table public.catalog_sale_presentations add constraint catalog_sale_presentations_base_units CHECK (base_units_total > 0::numeric);
alter table public.catalog_sale_presentations add constraint catalog_sale_presentations_compare_price CHECK (compare_at_price IS NULL OR compare_at_price >= 0::numeric);
alter table public.catalog_sale_presentations add constraint catalog_sale_presentations_content_shape CHECK (contains_presentation_id IS NULL AND contained_quantity IS NOT NULL AND contained_quantity > 0::numeric OR contains_presentation_id IS NOT NULL AND contained_quantity IS NULL AND contains_quantity IS NOT NULL AND contains_quantity > 0::numeric);
alter table public.catalog_sale_presentations add constraint catalog_sale_presentations_inventory_policy CHECK (inventory_policy IS NULL OR (inventory_policy = ANY (ARRAY['shared_base_units'::text, 'separate_by_presentation'::text])));
alter table public.catalog_sale_presentations add constraint catalog_sale_presentations_max_order CHECK (maximum_order_quantity IS NULL OR maximum_order_quantity >= minimum_order_quantity);
alter table public.catalog_sale_presentations add constraint catalog_sale_presentations_min_order CHECK (minimum_order_quantity >= 1);
alter table public.catalog_sale_presentations add constraint catalog_sale_presentations_no_self_contain CHECK (contains_presentation_id IS DISTINCT FROM id);
alter table public.catalog_sale_presentations add constraint catalog_sale_presentations_step CHECK (quantity_step >= 1);
alter table public.catalog_search_aliases add constraint catalog_search_aliases_pkey PRIMARY KEY (id);
alter table public.catalog_search_aliases add constraint catalog_search_aliases_term_unique UNIQUE (normalized_term, target_type, target_id);
alter table public.catalog_search_aliases add constraint catalog_search_aliases_target_type CHECK (target_type = ANY (ARRAY['category'::text, 'collection'::text, 'brand'::text, 'line'::text, 'color'::text, 'color_family'::text, 'size'::text, 'product'::text]));
alter table public.catalog_sizes add constraint catalog_sizes_pkey PRIMARY KEY (id);
alter table public.catalog_sizes add constraint catalog_sizes_numeric_check CHECK ((unit = ANY (ARRAY['pulgada'::text, 'cm'::text, 'm'::text, 'ml'::text, 'l'::text, 'g'::text, 'kg'::text])) AND numeric_value IS NOT NULL AND numeric_value > 0::numeric OR (unit = ANY (ARRAY['comercial'::text, 'otro'::text])));
alter table public.catalog_sizes add constraint catalog_sizes_unit_check CHECK (unit = ANY (ARRAY['pulgada'::text, 'cm'::text, 'm'::text, 'ml'::text, 'l'::text, 'g'::text, 'kg'::text, 'comercial'::text, 'otro'::text]));
alter table public.catalog_variant_attribute_values add constraint catalog_variant_attribute_values_pk PRIMARY KEY (variant_id, attribute_value_id);
alter table public.catalog_variants add constraint catalog_variants_pkey PRIMARY KEY (id);
alter table public.catalog_variants add constraint catalog_variants_unique_combination UNIQUE NULLS NOT DISTINCT (product_id, line_id, color_id, size_id, finish);
alter table public.catalog_variants add constraint catalog_variants_inventory_policy CHECK (inventory_policy = ANY (ARRAY['shared_base_units'::text, 'separate_by_presentation'::text]));
alter table public.configuracion add constraint configuracion_pkey PRIMARY KEY (clave);
alter table public.pedidos add constraint pedidos_pkey PRIMARY KEY (id);
alter table public.pedidos add constraint pedidos_folio_key UNIQUE (folio);
alter table public.pedidos add constraint pedidos_estado_check CHECK (estado = ANY (ARRAY['Por Surtir'::text, 'Armando Pedido'::text, 'Listo para Entrega'::text, 'Enviado'::text, 'Cancelado'::text]));
alter table public.pedidos add constraint pedidos_metodo_pago_check CHECK (metodo_pago = ANY (ARRAY['transferencia'::text, 'efectivo'::text, 'tarjeta'::text, 'otro'::text]));
alter table public.pedidos add constraint pedidos_pago_estado_check CHECK (pago_estado = ANY (ARRAY['pendiente'::text, 'confirmado'::text, 'rechazado'::text]));
alter table public.pedidos add constraint pedidos_total_check CHECK (total >= 0::numeric);
alter table public.profiles add constraint profiles_pkey PRIMARY KEY (id);
alter table public.profiles add constraint profiles_role_check CHECK (role = ANY (ARRAY['admin'::text, 'manager'::text, 'empleado'::text, 'viewer'::text]));
alter table public.profiles_pending add constraint profiles_pending_pkey PRIMARY KEY (email);
alter table public.profiles_pending add constraint profiles_pending_role_check CHECK (role = ANY (ARRAY['admin'::text, 'manager'::text, 'empleado'::text, 'viewer'::text]));

alter table public.admins add constraint admins_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.catalog_attribute_values add constraint catalog_attribute_values_attribute_id_fkey FOREIGN KEY (attribute_id) REFERENCES catalog_attributes(id) ON DELETE CASCADE;
alter table public.catalog_categories add constraint catalog_categories_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES catalog_categories(id) ON DELETE SET NULL;
alter table public.catalog_collection_products add constraint catalog_collection_products_collection_id_fkey FOREIGN KEY (collection_id) REFERENCES catalog_collections(id) ON DELETE CASCADE;
alter table public.catalog_collection_products add constraint catalog_collection_products_product_id_fkey FOREIGN KEY (product_id) REFERENCES catalog_products(id) ON DELETE CASCADE;
alter table public.catalog_colors add constraint catalog_colors_color_family_id_fkey FOREIGN KEY (color_family_id) REFERENCES catalog_color_families(id) ON DELETE RESTRICT;
alter table public.catalog_inventory add constraint catalog_inventory_location_id_fkey FOREIGN KEY (location_id) REFERENCES catalog_locations(id) ON DELETE RESTRICT;
alter table public.catalog_inventory add constraint catalog_inventory_sale_presentation_id_fkey FOREIGN KEY (sale_presentation_id) REFERENCES catalog_sale_presentations(id) ON DELETE CASCADE;
alter table public.catalog_inventory add constraint catalog_inventory_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES catalog_variants(id) ON DELETE CASCADE;
alter table public.catalog_line_colors add constraint catalog_line_colors_color_id_fkey FOREIGN KEY (color_id) REFERENCES catalog_colors(id) ON DELETE RESTRICT;
alter table public.catalog_line_colors add constraint catalog_line_colors_line_id_fkey FOREIGN KEY (line_id) REFERENCES catalog_product_lines(id) ON DELETE CASCADE;
alter table public.catalog_price_tiers add constraint catalog_price_tiers_sale_presentation_id_fkey FOREIGN KEY (sale_presentation_id) REFERENCES catalog_sale_presentations(id) ON DELETE CASCADE;
alter table public.catalog_product_images add constraint catalog_product_images_color_id_fkey FOREIGN KEY (color_id) REFERENCES catalog_colors(id) ON DELETE SET NULL;
alter table public.catalog_product_images add constraint catalog_product_images_line_id_fkey FOREIGN KEY (line_id) REFERENCES catalog_product_lines(id) ON DELETE SET NULL;
alter table public.catalog_product_images add constraint catalog_product_images_product_id_fkey FOREIGN KEY (product_id) REFERENCES catalog_products(id) ON DELETE CASCADE;
alter table public.catalog_product_images add constraint catalog_product_images_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES catalog_variants(id) ON DELETE CASCADE;
alter table public.catalog_product_lines add constraint catalog_product_lines_brand_id_fkey FOREIGN KEY (brand_id) REFERENCES catalog_brands(id) ON DELETE RESTRICT;
alter table public.catalog_product_relations add constraint catalog_product_relations_product_id_fkey FOREIGN KEY (product_id) REFERENCES catalog_products(id) ON DELETE CASCADE;
alter table public.catalog_product_relations add constraint catalog_product_relations_related_product_id_fkey FOREIGN KEY (related_product_id) REFERENCES catalog_products(id) ON DELETE CASCADE;
alter table public.catalog_products add constraint catalog_products_brand_id_fkey FOREIGN KEY (brand_id) REFERENCES catalog_brands(id) ON DELETE SET NULL;
alter table public.catalog_products add constraint catalog_products_category_id_fkey FOREIGN KEY (category_id) REFERENCES catalog_categories(id) ON DELETE RESTRICT;
alter table public.catalog_sale_presentations add constraint catalog_sale_presentations_contains_presentation_id_fkey FOREIGN KEY (contains_presentation_id) REFERENCES catalog_sale_presentations(id) ON DELETE RESTRICT;
alter table public.catalog_sale_presentations add constraint catalog_sale_presentations_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES catalog_variants(id) ON DELETE CASCADE;
alter table public.catalog_variant_attribute_values add constraint catalog_variant_attribute_values_attribute_value_id_fkey FOREIGN KEY (attribute_value_id) REFERENCES catalog_attribute_values(id) ON DELETE CASCADE;
alter table public.catalog_variant_attribute_values add constraint catalog_variant_attribute_values_variant_id_fkey FOREIGN KEY (variant_id) REFERENCES catalog_variants(id) ON DELETE CASCADE;
alter table public.catalog_variants add constraint catalog_variants_color_id_fkey FOREIGN KEY (color_id) REFERENCES catalog_colors(id) ON DELETE RESTRICT;
alter table public.catalog_variants add constraint catalog_variants_line_id_fkey FOREIGN KEY (line_id) REFERENCES catalog_product_lines(id) ON DELETE RESTRICT;
alter table public.catalog_variants add constraint catalog_variants_product_id_fkey FOREIGN KEY (product_id) REFERENCES catalog_products(id) ON DELETE CASCADE;
alter table public.catalog_variants add constraint catalog_variants_size_id_fkey FOREIGN KEY (size_id) REFERENCES catalog_sizes(id) ON DELETE RESTRICT;
alter table public.profiles add constraint profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.profiles_pending add constraint profiles_pending_invited_by_fkey FOREIGN KEY (invited_by) REFERENCES auth.users(id);

-- -----------------------------------------------------------------------------
-- Índices (los que no respaldan un constraint)
-- -----------------------------------------------------------------------------
CREATE INDEX catalog_attribute_values_attribute_idx ON public.catalog_attribute_values USING btree (attribute_id);
CREATE INDEX catalog_brands_active_idx ON public.catalog_brands USING btree (active, sort_order);
CREATE INDEX catalog_brands_name_trgm ON public.catalog_brands USING gin (name extensions.gin_trgm_ops);
CREATE INDEX catalog_categories_active_idx ON public.catalog_categories USING btree (active, sort_order);
CREATE INDEX catalog_categories_name_trgm ON public.catalog_categories USING gin (name extensions.gin_trgm_ops);
CREATE INDEX catalog_categories_parent_idx ON public.catalog_categories USING btree (parent_id) WHERE (parent_id IS NOT NULL);
CREATE INDEX catalog_collection_products_product_idx ON public.catalog_collection_products USING btree (product_id);
CREATE INDEX catalog_collections_active_idx ON public.catalog_collections USING btree (active, sort_order);
CREATE INDEX catalog_colors_active_idx ON public.catalog_colors USING btree (active);
CREATE INDEX catalog_colors_family_idx ON public.catalog_colors USING btree (color_family_id);
CREATE INDEX catalog_colors_name_trgm ON public.catalog_colors USING gin (exact_name extensions.gin_trgm_ops);
CREATE INDEX catalog_inventory_location_idx ON public.catalog_inventory USING btree (location_id);
CREATE INDEX catalog_inventory_presentation_idx ON public.catalog_inventory USING btree (sale_presentation_id) WHERE (sale_presentation_id IS NOT NULL);
CREATE INDEX catalog_inventory_variant_idx ON public.catalog_inventory USING btree (variant_id);
CREATE INDEX catalog_line_colors_color_idx ON public.catalog_line_colors USING btree (color_id);
CREATE INDEX catalog_line_colors_line_idx ON public.catalog_line_colors USING btree (line_id) WHERE (active = true);
CREATE INDEX catalog_price_tiers_presentation_idx ON public.catalog_price_tiers USING btree (sale_presentation_id) WHERE (active = true);
CREATE INDEX catalog_product_images_color_idx ON public.catalog_product_images USING btree (color_id) WHERE (color_id IS NOT NULL);
CREATE INDEX catalog_product_images_line_idx ON public.catalog_product_images USING btree (line_id) WHERE (line_id IS NOT NULL);
CREATE INDEX catalog_product_images_product_idx ON public.catalog_product_images USING btree (product_id);
CREATE INDEX catalog_product_images_variant_idx ON public.catalog_product_images USING btree (variant_id) WHERE (variant_id IS NOT NULL);
CREATE INDEX catalog_product_lines_active_idx ON public.catalog_product_lines USING btree (active, sort_order);
CREATE INDEX catalog_product_lines_brand_idx ON public.catalog_product_lines USING btree (brand_id);
CREATE INDEX catalog_product_lines_name_trgm ON public.catalog_product_lines USING gin (name extensions.gin_trgm_ops);
CREATE INDEX catalog_product_relations_related_idx ON public.catalog_product_relations USING btree (related_product_id);
CREATE INDEX catalog_products_active_idx ON public.catalog_products USING btree (active, featured, name);
CREATE INDEX catalog_products_brand_idx ON public.catalog_products USING btree (brand_id) WHERE (brand_id IS NOT NULL);
CREATE INDEX catalog_products_category_idx ON public.catalog_products USING btree (category_id);
CREATE INDEX catalog_products_name_trgm ON public.catalog_products USING gin (name extensions.gin_trgm_ops);
CREATE INDEX catalog_products_new_idx ON public.catalog_products USING btree (new_until) WHERE (new_until IS NOT NULL);
CREATE INDEX catalog_products_search_tsv_idx ON public.catalog_products USING gin (search_tsv);
CREATE INDEX catalog_sale_presentations_active_idx ON public.catalog_sale_presentations USING btree (active, sort_order);
CREATE INDEX catalog_sale_presentations_barcode_idx ON public.catalog_sale_presentations USING btree (barcode) WHERE (barcode IS NOT NULL);
CREATE INDEX catalog_sale_presentations_contains_idx ON public.catalog_sale_presentations USING btree (contains_presentation_id) WHERE (contains_presentation_id IS NOT NULL);
CREATE UNIQUE INDEX catalog_sale_presentations_sku_key ON public.catalog_sale_presentations USING btree (sku) WHERE (sku IS NOT NULL);
CREATE INDEX catalog_sale_presentations_variant_idx ON public.catalog_sale_presentations USING btree (variant_id);
CREATE INDEX catalog_search_aliases_target_idx ON public.catalog_search_aliases USING btree (target_type, target_id);
CREATE INDEX catalog_sizes_active_idx ON public.catalog_sizes USING btree (active, sort_order);
CREATE INDEX catalog_variant_attr_values_value_idx ON public.catalog_variant_attribute_values USING btree (attribute_value_id);
CREATE INDEX catalog_variants_active_idx ON public.catalog_variants USING btree (active);
CREATE INDEX catalog_variants_barcode_idx ON public.catalog_variants USING btree (barcode) WHERE (barcode IS NOT NULL);
CREATE INDEX catalog_variants_color_idx ON public.catalog_variants USING btree (color_id) WHERE (color_id IS NOT NULL);
CREATE INDEX catalog_variants_line_idx ON public.catalog_variants USING btree (line_id) WHERE (line_id IS NOT NULL);
CREATE INDEX catalog_variants_product_idx ON public.catalog_variants USING btree (product_id);
CREATE INDEX catalog_variants_size_idx ON public.catalog_variants USING btree (size_id) WHERE (size_id IS NOT NULL);
CREATE UNIQUE INDEX catalog_variants_sku_key ON public.catalog_variants USING btree (sku) WHERE (sku IS NOT NULL);
CREATE INDEX idx_pedidos_estado ON public.pedidos USING btree (estado);
CREATE INDEX idx_pedidos_folio ON public.pedidos USING btree (folio);
CREATE INDEX idx_pedidos_metodo_pago ON public.pedidos USING btree (metodo_pago);
CREATE INDEX idx_pedidos_pago_estado ON public.pedidos USING btree (pago_estado);
CREATE INDEX idx_pedidos_telefono ON public.pedidos USING btree (cliente_telefono);
CREATE INDEX idx_pedidos_telefono_created ON public.pedidos USING btree (cliente_telefono, created_at DESC);
CREATE UNIQUE INDEX pedidos_idempotency_key_unique ON public.pedidos USING btree (idempotency_key) WHERE (idempotency_key IS NOT NULL);
CREATE INDEX idx_profiles_activo ON public.profiles USING btree (activo);
CREATE INDEX idx_profiles_role ON public.profiles USING btree (role);
CREATE UNIQUE INDEX idx_profiles_pending_token ON public.profiles_pending USING btree (token);

-- -----------------------------------------------------------------------------
-- Triggers
-- -----------------------------------------------------------------------------
CREATE TRIGGER catalog_set_updated_at BEFORE UPDATE ON catalog_brands FOR EACH ROW EXECUTE FUNCTION catalog_set_updated_at();
CREATE TRIGGER catalog_categories_no_cycle BEFORE INSERT OR UPDATE OF parent_id ON catalog_categories FOR EACH ROW WHEN (new.parent_id IS NOT NULL) EXECUTE FUNCTION catalog_prevent_category_cycle();
CREATE TRIGGER catalog_set_updated_at BEFORE UPDATE ON catalog_categories FOR EACH ROW EXECUTE FUNCTION catalog_set_updated_at();
CREATE TRIGGER catalog_set_updated_at BEFORE UPDATE ON catalog_collections FOR EACH ROW EXECUTE FUNCTION catalog_set_updated_at();
CREATE TRIGGER catalog_set_updated_at BEFORE UPDATE ON catalog_colors FOR EACH ROW EXECUTE FUNCTION catalog_set_updated_at();
CREATE TRIGGER catalog_inventory_policy_check BEFORE INSERT OR UPDATE OF variant_id, sale_presentation_id ON catalog_inventory FOR EACH ROW EXECUTE FUNCTION catalog_check_inventory_policy();
CREATE TRIGGER catalog_set_updated_at BEFORE UPDATE ON catalog_inventory FOR EACH ROW EXECUTE FUNCTION catalog_set_updated_at();
CREATE TRIGGER catalog_set_updated_at BEFORE UPDATE ON catalog_line_colors FOR EACH ROW EXECUTE FUNCTION catalog_set_updated_at();
CREATE TRIGGER catalog_set_updated_at BEFORE UPDATE ON catalog_locations FOR EACH ROW EXECUTE FUNCTION catalog_set_updated_at();
CREATE TRIGGER catalog_set_updated_at BEFORE UPDATE ON catalog_price_tiers FOR EACH ROW EXECUTE FUNCTION catalog_set_updated_at();
CREATE TRIGGER catalog_set_updated_at BEFORE UPDATE ON catalog_product_lines FOR EACH ROW EXECUTE FUNCTION catalog_set_updated_at();
CREATE TRIGGER catalog_set_updated_at BEFORE UPDATE ON catalog_products FOR EACH ROW EXECUTE FUNCTION catalog_set_updated_at();
CREATE TRIGGER catalog_sale_presentations_no_cycle BEFORE INSERT OR UPDATE OF contains_presentation_id ON catalog_sale_presentations FOR EACH ROW WHEN (new.contains_presentation_id IS NOT NULL) EXECUTE FUNCTION catalog_prevent_presentation_cycle();
CREATE TRIGGER catalog_sale_presentations_same_variant BEFORE INSERT OR UPDATE OF contains_presentation_id, variant_id ON catalog_sale_presentations FOR EACH ROW WHEN (new.contains_presentation_id IS NOT NULL) EXECUTE FUNCTION catalog_check_nested_same_variant();
CREATE TRIGGER catalog_set_updated_at BEFORE UPDATE ON catalog_sale_presentations FOR EACH ROW EXECUTE FUNCTION catalog_set_updated_at();
CREATE TRIGGER catalog_set_updated_at BEFORE UPDATE ON catalog_sizes FOR EACH ROW EXECUTE FUNCTION catalog_set_updated_at();
CREATE TRIGGER catalog_set_updated_at BEFORE UPDATE ON catalog_variants FOR EACH ROW EXECUTE FUNCTION catalog_set_updated_at();
CREATE TRIGGER tr_order_rate_limit BEFORE INSERT ON pedidos FOR EACH ROW EXECUTE FUNCTION check_order_rate_limit();
CREATE TRIGGER trg_pedidos_updated_at BEFORE UPDATE ON pedidos FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER validate_pedido_update_before_update BEFORE UPDATE ON pedidos FOR EACH ROW EXECUTE FUNCTION validate_pedido_update();
CREATE TRIGGER zz_normalize_public_pedido_before_insert BEFORE INSERT ON pedidos FOR EACH ROW EXECUTE FUNCTION normalize_public_pedido();
CREATE TRIGGER on_profile_updated BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_profile_timestamp();
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- -----------------------------------------------------------------------------
-- RLS y políticas
-- -----------------------------------------------------------------------------
alter table public.admins enable row level security;
alter table public.catalog_attribute_values enable row level security;
alter table public.catalog_attributes enable row level security;
alter table public.catalog_brands enable row level security;
alter table public.catalog_categories enable row level security;
alter table public.catalog_collection_products enable row level security;
alter table public.catalog_collections enable row level security;
alter table public.catalog_color_families enable row level security;
alter table public.catalog_colors enable row level security;
alter table public.catalog_inventory enable row level security;
alter table public.catalog_line_colors enable row level security;
alter table public.catalog_locations enable row level security;
alter table public.catalog_price_tiers enable row level security;
alter table public.catalog_product_images enable row level security;
alter table public.catalog_product_lines enable row level security;
alter table public.catalog_product_relations enable row level security;
alter table public.catalog_products enable row level security;
alter table public.catalog_sale_presentations enable row level security;
alter table public.catalog_search_aliases enable row level security;
alter table public.catalog_sizes enable row level security;
alter table public.catalog_variant_attribute_values enable row level security;
alter table public.catalog_variants enable row level security;
alter table public.configuracion enable row level security;
alter table public.pedidos enable row level security;
alter table public.profiles enable row level security;
alter table public.profiles_pending enable row level security;

create policy catalog_attribute_values_admin_delete on public.catalog_attribute_values as permissive for delete to authenticated
  using (has_role(ARRAY['admin'::text]));
create policy catalog_attribute_values_manager_insert on public.catalog_attribute_values as permissive for insert to authenticated
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_attribute_values_manager_update on public.catalog_attribute_values as permissive for update to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text]))
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_attribute_values_panel_select on public.catalog_attribute_values as permissive for select to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text, 'empleado'::text, 'viewer'::text]));
create policy catalog_attribute_values_public_select on public.catalog_attribute_values as permissive for select to anon
  using ((active = true));
create policy catalog_attributes_admin_delete on public.catalog_attributes as permissive for delete to authenticated
  using (has_role(ARRAY['admin'::text]));
create policy catalog_attributes_manager_insert on public.catalog_attributes as permissive for insert to authenticated
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_attributes_manager_update on public.catalog_attributes as permissive for update to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text]))
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_attributes_panel_select on public.catalog_attributes as permissive for select to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text, 'empleado'::text, 'viewer'::text]));
create policy catalog_attributes_public_select on public.catalog_attributes as permissive for select to anon
  using ((active = true));
create policy catalog_brands_admin_delete on public.catalog_brands as permissive for delete to authenticated
  using (has_role(ARRAY['admin'::text]));
create policy catalog_brands_manager_insert on public.catalog_brands as permissive for insert to authenticated
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_brands_manager_update on public.catalog_brands as permissive for update to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text]))
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_brands_panel_select on public.catalog_brands as permissive for select to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text, 'empleado'::text, 'viewer'::text]));
create policy catalog_brands_public_select on public.catalog_brands as permissive for select to anon
  using ((active = true));
create policy catalog_categories_admin_delete on public.catalog_categories as permissive for delete to authenticated
  using (has_role(ARRAY['admin'::text]));
create policy catalog_categories_manager_insert on public.catalog_categories as permissive for insert to authenticated
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_categories_manager_update on public.catalog_categories as permissive for update to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text]))
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_categories_panel_select on public.catalog_categories as permissive for select to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text, 'empleado'::text, 'viewer'::text]));
create policy catalog_categories_public_select on public.catalog_categories as permissive for select to anon
  using ((active = true));
create policy catalog_collection_products_admin_delete on public.catalog_collection_products as permissive for delete to authenticated
  using (has_role(ARRAY['admin'::text]));
create policy catalog_collection_products_manager_insert on public.catalog_collection_products as permissive for insert to authenticated
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_collection_products_manager_update on public.catalog_collection_products as permissive for update to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text]))
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_collection_products_panel_select on public.catalog_collection_products as permissive for select to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text, 'empleado'::text, 'viewer'::text]));
create policy catalog_collection_products_public_select on public.catalog_collection_products as permissive for select to anon
  using (true);
create policy catalog_collections_admin_delete on public.catalog_collections as permissive for delete to authenticated
  using (has_role(ARRAY['admin'::text]));
create policy catalog_collections_manager_insert on public.catalog_collections as permissive for insert to authenticated
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_collections_manager_update on public.catalog_collections as permissive for update to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text]))
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_collections_panel_select on public.catalog_collections as permissive for select to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text, 'empleado'::text, 'viewer'::text]));
create policy catalog_collections_public_select on public.catalog_collections as permissive for select to anon
  using ((active = true));
create policy catalog_color_families_admin_delete on public.catalog_color_families as permissive for delete to authenticated
  using (has_role(ARRAY['admin'::text]));
create policy catalog_color_families_manager_insert on public.catalog_color_families as permissive for insert to authenticated
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_color_families_manager_update on public.catalog_color_families as permissive for update to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text]))
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_color_families_panel_select on public.catalog_color_families as permissive for select to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text, 'empleado'::text, 'viewer'::text]));
create policy catalog_color_families_public_select on public.catalog_color_families as permissive for select to anon
  using ((active = true));
create policy catalog_colors_admin_delete on public.catalog_colors as permissive for delete to authenticated
  using (has_role(ARRAY['admin'::text]));
create policy catalog_colors_manager_insert on public.catalog_colors as permissive for insert to authenticated
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_colors_manager_update on public.catalog_colors as permissive for update to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text]))
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_colors_panel_select on public.catalog_colors as permissive for select to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text, 'empleado'::text, 'viewer'::text]));
create policy catalog_colors_public_select on public.catalog_colors as permissive for select to anon
  using ((active = true));
create policy catalog_inventory_admin_delete on public.catalog_inventory as permissive for delete to authenticated
  using (has_role(ARRAY['admin'::text]));
create policy catalog_inventory_manager_insert on public.catalog_inventory as permissive for insert to authenticated
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_inventory_manager_update on public.catalog_inventory as permissive for update to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text]))
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_inventory_panel_select on public.catalog_inventory as permissive for select to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text, 'empleado'::text, 'viewer'::text]));
create policy catalog_line_colors_admin_delete on public.catalog_line_colors as permissive for delete to authenticated
  using (has_role(ARRAY['admin'::text]));
create policy catalog_line_colors_manager_insert on public.catalog_line_colors as permissive for insert to authenticated
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_line_colors_manager_update on public.catalog_line_colors as permissive for update to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text]))
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_line_colors_panel_select on public.catalog_line_colors as permissive for select to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text, 'empleado'::text, 'viewer'::text]));
create policy catalog_line_colors_public_select on public.catalog_line_colors as permissive for select to anon
  using ((active = true));
create policy catalog_locations_admin_delete on public.catalog_locations as permissive for delete to authenticated
  using (has_role(ARRAY['admin'::text]));
create policy catalog_locations_manager_insert on public.catalog_locations as permissive for insert to authenticated
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_locations_manager_update on public.catalog_locations as permissive for update to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text]))
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_locations_panel_select on public.catalog_locations as permissive for select to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text, 'empleado'::text, 'viewer'::text]));
create policy catalog_price_tiers_admin_delete on public.catalog_price_tiers as permissive for delete to authenticated
  using (has_role(ARRAY['admin'::text]));
create policy catalog_price_tiers_manager_insert on public.catalog_price_tiers as permissive for insert to authenticated
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_price_tiers_manager_update on public.catalog_price_tiers as permissive for update to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text]))
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_price_tiers_panel_select on public.catalog_price_tiers as permissive for select to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text, 'empleado'::text, 'viewer'::text]));
create policy catalog_price_tiers_public_select on public.catalog_price_tiers as permissive for select to anon
  using ((active = true));
create policy catalog_product_images_admin_delete on public.catalog_product_images as permissive for delete to authenticated
  using (has_role(ARRAY['admin'::text]));
create policy catalog_product_images_manager_insert on public.catalog_product_images as permissive for insert to authenticated
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_product_images_manager_update on public.catalog_product_images as permissive for update to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text]))
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_product_images_panel_select on public.catalog_product_images as permissive for select to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text, 'empleado'::text, 'viewer'::text]));
create policy catalog_product_images_public_select on public.catalog_product_images as permissive for select to anon
  using ((active = true));
create policy catalog_product_lines_admin_delete on public.catalog_product_lines as permissive for delete to authenticated
  using (has_role(ARRAY['admin'::text]));
create policy catalog_product_lines_manager_insert on public.catalog_product_lines as permissive for insert to authenticated
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_product_lines_manager_update on public.catalog_product_lines as permissive for update to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text]))
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_product_lines_panel_select on public.catalog_product_lines as permissive for select to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text, 'empleado'::text, 'viewer'::text]));
create policy catalog_product_lines_public_select on public.catalog_product_lines as permissive for select to anon
  using ((active = true));
create policy catalog_product_relations_admin_delete on public.catalog_product_relations as permissive for delete to authenticated
  using (has_role(ARRAY['admin'::text]));
create policy catalog_product_relations_manager_insert on public.catalog_product_relations as permissive for insert to authenticated
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_product_relations_manager_update on public.catalog_product_relations as permissive for update to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text]))
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_product_relations_panel_select on public.catalog_product_relations as permissive for select to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text, 'empleado'::text, 'viewer'::text]));
create policy catalog_product_relations_public_select on public.catalog_product_relations as permissive for select to anon
  using (true);
create policy catalog_products_admin_delete on public.catalog_products as permissive for delete to authenticated
  using (has_role(ARRAY['admin'::text]));
create policy catalog_products_manager_insert on public.catalog_products as permissive for insert to authenticated
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_products_manager_update on public.catalog_products as permissive for update to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text]))
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_products_panel_select on public.catalog_products as permissive for select to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text, 'empleado'::text, 'viewer'::text]));
create policy catalog_products_public_select on public.catalog_products as permissive for select to anon
  using ((active = true));
create policy catalog_sale_presentations_admin_delete on public.catalog_sale_presentations as permissive for delete to authenticated
  using (has_role(ARRAY['admin'::text]));
create policy catalog_sale_presentations_manager_insert on public.catalog_sale_presentations as permissive for insert to authenticated
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_sale_presentations_manager_update on public.catalog_sale_presentations as permissive for update to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text]))
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_sale_presentations_panel_select on public.catalog_sale_presentations as permissive for select to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text, 'empleado'::text, 'viewer'::text]));
create policy catalog_sale_presentations_public_select on public.catalog_sale_presentations as permissive for select to anon
  using ((active = true));
create policy catalog_search_aliases_admin_delete on public.catalog_search_aliases as permissive for delete to authenticated
  using (has_role(ARRAY['admin'::text]));
create policy catalog_search_aliases_manager_insert on public.catalog_search_aliases as permissive for insert to authenticated
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_search_aliases_manager_update on public.catalog_search_aliases as permissive for update to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text]))
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_search_aliases_panel_select on public.catalog_search_aliases as permissive for select to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text, 'empleado'::text, 'viewer'::text]));
create policy catalog_search_aliases_public_select on public.catalog_search_aliases as permissive for select to anon
  using ((active = true));
create policy catalog_sizes_admin_delete on public.catalog_sizes as permissive for delete to authenticated
  using (has_role(ARRAY['admin'::text]));
create policy catalog_sizes_manager_insert on public.catalog_sizes as permissive for insert to authenticated
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_sizes_manager_update on public.catalog_sizes as permissive for update to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text]))
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_sizes_panel_select on public.catalog_sizes as permissive for select to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text, 'empleado'::text, 'viewer'::text]));
create policy catalog_sizes_public_select on public.catalog_sizes as permissive for select to anon
  using ((active = true));
create policy catalog_variant_attribute_values_admin_delete on public.catalog_variant_attribute_values as permissive for delete to authenticated
  using (has_role(ARRAY['admin'::text]));
create policy catalog_variant_attribute_values_manager_insert on public.catalog_variant_attribute_values as permissive for insert to authenticated
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_variant_attribute_values_manager_update on public.catalog_variant_attribute_values as permissive for update to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text]))
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_variant_attribute_values_panel_select on public.catalog_variant_attribute_values as permissive for select to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text, 'empleado'::text, 'viewer'::text]));
create policy catalog_variant_attribute_values_public_select on public.catalog_variant_attribute_values as permissive for select to anon
  using (true);
create policy catalog_variants_admin_delete on public.catalog_variants as permissive for delete to authenticated
  using (has_role(ARRAY['admin'::text]));
create policy catalog_variants_manager_insert on public.catalog_variants as permissive for insert to authenticated
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_variants_manager_update on public.catalog_variants as permissive for update to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text]))
  with check (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy catalog_variants_panel_select on public.catalog_variants as permissive for select to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text, 'empleado'::text, 'viewer'::text]));
create policy catalog_variants_public_select on public.catalog_variants as permissive for select to anon
  using ((active = true));
create policy configuracion_admin_insert on public.configuracion as permissive for insert to authenticated
  with check (has_role(ARRAY['admin'::text]));
create policy configuracion_admin_update on public.configuracion as permissive for update to authenticated
  using (has_role(ARRAY['admin'::text]))
  with check (has_role(ARRAY['admin'::text]));
create policy configuracion_panel_select on public.configuracion as permissive for select to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text]));
create policy configuracion_public_select on public.configuracion as permissive for select to anon, authenticated
  using ((clave = ANY (ARRAY['anuncio'::text, 'pedidos_habilitados'::text, 'catalogo_categorias'::text, 'colores_agotados'::text])));
create policy pedidos_panel_select on public.pedidos as permissive for select to authenticated
  using (has_role(ARRAY['admin'::text, 'manager'::text, 'empleado'::text, 'viewer'::text]));
create policy pedidos_public_insert on public.pedidos as permissive for insert to anon, authenticated
  with check (((estado = 'Por Surtir'::text) AND (notificado_estado IS NULL) AND (fecha_envio IS NULL) AND (fecha_cancelado IS NULL) AND (pago_estado = 'pendiente'::text) AND (metodo_pago IS NULL) AND (pago_fecha IS NULL) AND (pago_notas IS NULL) AND ((char_length(btrim(cliente_nombre)) >= 2) AND (char_length(btrim(cliente_nombre)) <= 120)) AND (cliente_telefono ~ '^[0-9]{10}$'::text) AND (tipo_entrega = ANY (ARRAY['tienda'::text, 'envio'::text])) AND (((tipo_entrega = 'tienda'::text) AND ((direccion IS NULL) OR (char_length(direccion) <= 500))) OR ((tipo_entrega = 'envio'::text) AND ((char_length(btrim(direccion)) >= 5) AND (char_length(btrim(direccion)) <= 500)))) AND (total > (0)::numeric) AND (total <= (1000000)::numeric) AND (jsonb_typeof(detalles_json) = 'array'::text) AND
CASE
    WHEN (jsonb_typeof(detalles_json) = 'array'::text) THEN ((jsonb_array_length(detalles_json) >= 1) AND (jsonb_array_length(detalles_json) <= 200))
    ELSE false
END AND (octet_length((detalles_json)::text) <= 200000)));
create policy pedidos_staff_update on public.pedidos as permissive for update to authenticated
  using ((has_role(ARRAY['admin'::text, 'manager'::text]) OR (has_role(ARRAY['empleado'::text]) AND (estado <> 'Cancelado'::text))))
  with check ((has_role(ARRAY['admin'::text, 'manager'::text]) OR (has_role(ARRAY['empleado'::text]) AND (estado <> 'Cancelado'::text))));
create policy "Admins leen todos los perfiles" on public.profiles as permissive for select to public
  using (has_role(ARRAY['admin'::text]));
create policy "Admins modifican perfiles" on public.profiles as permissive for all to public
  using (has_role(ARRAY['admin'::text]));
create policy "Usuarios leen su propio perfil" on public.profiles as permissive for select to public
  using ((auth.uid() = id));
create policy "Lectura por token válido" on public.profiles_pending as permissive for select to anon
  using ((expires_at > now()));
create policy "Solo admins manejan invitaciones" on public.profiles_pending as permissive for all to public
  using (has_role(ARRAY['admin'::text]));

-- -----------------------------------------------------------------------------
-- Grants (exactos: se revoca lo que dan los default privileges de Supabase)
-- -----------------------------------------------------------------------------
revoke all on table public.admins from public, anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.admins to service_role;
revoke all on table public.catalog_attribute_values from public, anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.catalog_attribute_values to service_role;
grant SELECT on table public.catalog_attribute_values to anon;
grant INSERT, SELECT, UPDATE, DELETE on table public.catalog_attribute_values to authenticated;
revoke all on table public.catalog_attributes from public, anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.catalog_attributes to service_role;
grant SELECT on table public.catalog_attributes to anon;
grant INSERT, SELECT, UPDATE, DELETE on table public.catalog_attributes to authenticated;
revoke all on table public.catalog_brands from public, anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.catalog_brands to service_role;
grant SELECT on table public.catalog_brands to anon;
grant INSERT, SELECT, UPDATE, DELETE on table public.catalog_brands to authenticated;
revoke all on table public.catalog_categories from public, anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.catalog_categories to service_role;
grant SELECT on table public.catalog_categories to anon;
grant INSERT, SELECT, UPDATE, DELETE on table public.catalog_categories to authenticated;
revoke all on table public.catalog_collection_products from public, anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.catalog_collection_products to service_role;
grant SELECT on table public.catalog_collection_products to anon;
grant INSERT, SELECT, UPDATE, DELETE on table public.catalog_collection_products to authenticated;
revoke all on table public.catalog_collections from public, anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.catalog_collections to service_role;
grant SELECT on table public.catalog_collections to anon;
grant INSERT, SELECT, UPDATE, DELETE on table public.catalog_collections to authenticated;
revoke all on table public.catalog_color_families from public, anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.catalog_color_families to service_role;
grant SELECT on table public.catalog_color_families to anon;
grant INSERT, SELECT, UPDATE, DELETE on table public.catalog_color_families to authenticated;
revoke all on table public.catalog_colors from public, anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.catalog_colors to service_role;
grant SELECT on table public.catalog_colors to anon;
grant INSERT, SELECT, UPDATE, DELETE on table public.catalog_colors to authenticated;
revoke all on table public.catalog_inventory from public, anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.catalog_inventory to service_role;
grant INSERT, SELECT, UPDATE, DELETE on table public.catalog_inventory to authenticated;
revoke all on table public.catalog_line_colors from public, anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.catalog_line_colors to service_role;
grant SELECT on table public.catalog_line_colors to anon;
grant INSERT, SELECT, UPDATE, DELETE on table public.catalog_line_colors to authenticated;
revoke all on table public.catalog_locations from public, anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.catalog_locations to service_role;
grant INSERT, SELECT, UPDATE, DELETE on table public.catalog_locations to authenticated;
revoke all on table public.catalog_price_tiers from public, anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.catalog_price_tiers to service_role;
grant SELECT on table public.catalog_price_tiers to anon;
grant INSERT, SELECT, UPDATE, DELETE on table public.catalog_price_tiers to authenticated;
revoke all on table public.catalog_product_images from public, anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.catalog_product_images to service_role;
grant SELECT on table public.catalog_product_images to anon;
grant INSERT, SELECT, UPDATE, DELETE on table public.catalog_product_images to authenticated;
revoke all on table public.catalog_product_lines from public, anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.catalog_product_lines to service_role;
grant SELECT on table public.catalog_product_lines to anon;
grant INSERT, SELECT, UPDATE, DELETE on table public.catalog_product_lines to authenticated;
revoke all on table public.catalog_product_relations from public, anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.catalog_product_relations to service_role;
grant SELECT on table public.catalog_product_relations to anon;
grant INSERT, SELECT, UPDATE, DELETE on table public.catalog_product_relations to authenticated;
revoke all on table public.catalog_products from public, anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.catalog_products to service_role;
grant SELECT on table public.catalog_products to anon;
grant INSERT, SELECT, UPDATE, DELETE on table public.catalog_products to authenticated;
revoke all on table public.catalog_sale_presentations from public, anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.catalog_sale_presentations to service_role;
grant SELECT on table public.catalog_sale_presentations to anon;
grant INSERT, SELECT, UPDATE, DELETE on table public.catalog_sale_presentations to authenticated;
revoke all on table public.catalog_search_aliases from public, anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.catalog_search_aliases to service_role;
grant SELECT on table public.catalog_search_aliases to anon;
grant INSERT, SELECT, UPDATE, DELETE on table public.catalog_search_aliases to authenticated;
revoke all on table public.catalog_sizes from public, anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.catalog_sizes to service_role;
grant SELECT on table public.catalog_sizes to anon;
grant INSERT, SELECT, UPDATE, DELETE on table public.catalog_sizes to authenticated;
revoke all on table public.catalog_variant_attribute_values from public, anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.catalog_variant_attribute_values to service_role;
grant SELECT on table public.catalog_variant_attribute_values to anon;
grant INSERT, SELECT, UPDATE, DELETE on table public.catalog_variant_attribute_values to authenticated;
revoke all on table public.catalog_variants from public, anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.catalog_variants to service_role;
grant SELECT on table public.catalog_variants to anon;
grant INSERT, SELECT, UPDATE, DELETE on table public.catalog_variants to authenticated;
revoke all on table public.configuracion from public, anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.configuracion to service_role;
grant SELECT on table public.configuracion to anon;
grant INSERT, SELECT, UPDATE on table public.configuracion to authenticated;
revoke all on table public.pedidos from public, anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.pedidos to service_role;
grant INSERT, SELECT, UPDATE on table public.pedidos to authenticated;
revoke all on table public.profiles from public, anon, authenticated, service_role;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.profiles to anon;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.profiles to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.profiles to service_role;
revoke all on table public.profiles_pending from public, anon, authenticated, service_role;
grant INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.profiles_pending to anon;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.profiles_pending to authenticated;
grant INSERT, SELECT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN on table public.profiles_pending to service_role;

revoke all on function public.buscar_pedido_por_folio(text) from public, anon, authenticated, service_role;
grant EXECUTE on function public.buscar_pedido_por_folio(text) to anon;
grant EXECUTE on function public.buscar_pedido_por_folio(text) to authenticated;
grant EXECUTE on function public.buscar_pedido_por_folio(text) to service_role;
revoke all on function public.catalog_admin_apply_commercial_rows(uuid,jsonb) from public, anon, authenticated, service_role;
grant EXECUTE on function public.catalog_admin_apply_commercial_rows(uuid,jsonb) to authenticated;
grant EXECUTE on function public.catalog_admin_apply_commercial_rows(uuid,jsonb) to service_role;
revoke all on function public.catalog_cancel_order_inventory(uuid) from public, anon, authenticated, service_role;
grant EXECUTE on function public.catalog_cancel_order_inventory(uuid) to authenticated;
grant EXECUTE on function public.catalog_cancel_order_inventory(uuid) to service_role;
revoke all on function public.catalog_check_inventory_policy() from public, anon, authenticated, service_role;
grant EXECUTE on function public.catalog_check_inventory_policy() to anon;
grant EXECUTE on function public.catalog_check_inventory_policy() to authenticated;
grant EXECUTE on function public.catalog_check_inventory_policy() to service_role;
revoke all on function public.catalog_check_nested_same_variant() from public, anon, authenticated, service_role;
grant EXECUTE on function public.catalog_check_nested_same_variant() to anon;
grant EXECUTE on function public.catalog_check_nested_same_variant() to authenticated;
grant EXECUTE on function public.catalog_check_nested_same_variant() to service_role;
revoke all on function public.catalog_create_order(text,text,text,text,jsonb,uuid,text) from public, anon, authenticated, service_role;
grant EXECUTE on function public.catalog_create_order(text,text,text,text,jsonb,uuid,text) to anon;
grant EXECUTE on function public.catalog_create_order(text,text,text,text,jsonb,uuid,text) to authenticated;
grant EXECUTE on function public.catalog_create_order(text,text,text,text,jsonb,uuid,text) to service_role;
revoke all on function public.catalog_create_order_core(text,text,text,text,jsonb,uuid,text) from public, anon, authenticated, service_role;
grant EXECUTE on function public.catalog_create_order_core(text,text,text,text,jsonb,uuid,text) to service_role;
revoke all on function public.catalog_fulfill_order(uuid,jsonb) from public, anon, authenticated, service_role;
grant EXECUTE on function public.catalog_fulfill_order(uuid,jsonb) to authenticated;
grant EXECUTE on function public.catalog_fulfill_order(uuid,jsonb) to service_role;
revoke all on function public.catalog_get_facets(text,text,text) from public, anon, authenticated, service_role;
grant EXECUTE on function public.catalog_get_facets(text,text,text) to anon;
grant EXECUTE on function public.catalog_get_facets(text,text,text) to authenticated;
grant EXECUTE on function public.catalog_get_facets(text,text,text) to service_role;
revoke all on function public.catalog_get_product_detail(text) from public, anon, authenticated, service_role;
grant EXECUTE on function public.catalog_get_product_detail(text) to anon;
grant EXECUTE on function public.catalog_get_product_detail(text) to authenticated;
grant EXECUTE on function public.catalog_get_product_detail(text) to service_role;
revoke all on function public.catalog_list_cards(text,text,text[],text[],text[],text[],uuid[],text,numeric,numeric,boolean,text,text,integer,integer) from public, anon, authenticated, service_role;
grant EXECUTE on function public.catalog_list_cards(text,text,text[],text[],text[],text[],uuid[],text,numeric,numeric,boolean,text,text,integer,integer) to anon;
grant EXECUTE on function public.catalog_list_cards(text,text,text[],text[],text[],text[],uuid[],text,numeric,numeric,boolean,text,text,integer,integer) to authenticated;
grant EXECUTE on function public.catalog_list_cards(text,text,text[],text[],text[],text[],uuid[],text,numeric,numeric,boolean,text,text,integer,integer) to service_role;
revoke all on function public.catalog_normalize_text(text) from public, anon, authenticated, service_role;
grant EXECUTE on function public.catalog_normalize_text(text) to anon;
grant EXECUTE on function public.catalog_normalize_text(text) to authenticated;
grant EXECUTE on function public.catalog_normalize_text(text) to service_role;
revoke all on function public.catalog_prevent_category_cycle() from public, anon, authenticated, service_role;
grant EXECUTE on function public.catalog_prevent_category_cycle() to anon;
grant EXECUTE on function public.catalog_prevent_category_cycle() to authenticated;
grant EXECUTE on function public.catalog_prevent_category_cycle() to service_role;
revoke all on function public.catalog_prevent_presentation_cycle() from public, anon, authenticated, service_role;
grant EXECUTE on function public.catalog_prevent_presentation_cycle() to anon;
grant EXECUTE on function public.catalog_prevent_presentation_cycle() to authenticated;
grant EXECUTE on function public.catalog_prevent_presentation_cycle() to service_role;
revoke all on function public.catalog_resolve_price(uuid,integer) from public, anon, authenticated, service_role;
grant EXECUTE on function public.catalog_resolve_price(uuid,integer) to anon;
grant EXECUTE on function public.catalog_resolve_price(uuid,integer) to authenticated;
grant EXECUTE on function public.catalog_resolve_price(uuid,integer) to service_role;
revoke all on function public.catalog_search(text,integer) from public, anon, authenticated, service_role;
grant EXECUTE on function public.catalog_search(text,integer) to anon;
grant EXECUTE on function public.catalog_search(text,integer) to authenticated;
grant EXECUTE on function public.catalog_search(text,integer) to service_role;
revoke all on function public.catalog_set_updated_at() from public, anon, authenticated, service_role;
grant EXECUTE on function public.catalog_set_updated_at() to anon;
grant EXECUTE on function public.catalog_set_updated_at() to authenticated;
grant EXECUTE on function public.catalog_set_updated_at() to service_role;
revoke all on function public.catalog_validate_cart(jsonb) from public, anon, authenticated, service_role;
grant EXECUTE on function public.catalog_validate_cart(jsonb) to anon;
grant EXECUTE on function public.catalog_validate_cart(jsonb) to authenticated;
grant EXECUTE on function public.catalog_validate_cart(jsonb) to service_role;
revoke all on function public.check_email_exists(text) from public, anon, authenticated, service_role;
grant EXECUTE on function public.check_email_exists(text) to authenticated;
grant EXECUTE on function public.check_email_exists(text) to service_role;
revoke all on function public.check_order_rate_limit() from public, anon, authenticated, service_role;
grant EXECUTE on function public.check_order_rate_limit() to service_role;
revoke all on function public.generar_folio() from public, anon, authenticated, service_role;
grant EXECUTE on function public.generar_folio() to service_role;
revoke all on function public.get_invite_by_token(uuid) from public, anon, authenticated, service_role;
grant EXECUTE on function public.get_invite_by_token(uuid) to anon;
grant EXECUTE on function public.get_invite_by_token(uuid) to authenticated;
grant EXECUTE on function public.get_invite_by_token(uuid) to service_role;
revoke all on function public.handle_new_user() from public, anon, authenticated, service_role;
grant EXECUTE on function public.handle_new_user() to service_role;
revoke all on function public.has_role(text[]) from public, anon, authenticated, service_role;
grant EXECUTE on function public.has_role(text[]) to authenticated;
grant EXECUTE on function public.has_role(text[]) to service_role;
revoke all on function public.normalize_public_pedido() from public, anon, authenticated, service_role;
grant EXECUTE on function public.normalize_public_pedido() to anon;
grant EXECUTE on function public.normalize_public_pedido() to authenticated;
grant EXECUTE on function public.normalize_public_pedido() to service_role;
revoke all on function public.set_updated_at() from public, anon, authenticated, service_role;
grant EXECUTE on function public.set_updated_at() to service_role;
revoke all on function public.update_profile_timestamp() from public, anon, authenticated, service_role;
grant EXECUTE on function public.update_profile_timestamp() to service_role;
revoke all on function public.validate_pedido_update() from public, anon, authenticated, service_role;
grant EXECUTE on function public.validate_pedido_update() to anon;
grant EXECUTE on function public.validate_pedido_update() to authenticated;
grant EXECUTE on function public.validate_pedido_update() to service_role;

-- -----------------------------------------------------------------------------
-- Realtime
-- -----------------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_catalog.pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
end
$$;
alter publication supabase_realtime add table public.catalog_inventory, public.catalog_products, public.catalog_sale_presentations, public.catalog_variants, public.configuracion, public.pedidos;

-- -----------------------------------------------------------------------------
-- Storage
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('productos-imagenes', 'productos-imagenes', true, 5242880, array['image/avif', 'image/jpeg', 'image/png', 'image/webp']::text[])
on conflict (id) do update set name = excluded.name, public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
create policy "Equipo catálogo actualiza imágenes productos" on storage.objects as permissive for update to authenticated
  using (((bucket_id = 'productos-imagenes'::text) AND ( SELECT has_role(ARRAY['admin'::text, 'manager'::text]) AS has_role)))
  with check (((bucket_id = 'productos-imagenes'::text) AND ( SELECT has_role(ARRAY['admin'::text, 'manager'::text]) AS has_role)));
create policy "Equipo catálogo elimina imágenes productos" on storage.objects as permissive for delete to authenticated
  using (((bucket_id = 'productos-imagenes'::text) AND ( SELECT has_role(ARRAY['admin'::text, 'manager'::text]) AS has_role)));
create policy "Equipo catálogo lista imágenes productos" on storage.objects as permissive for select to authenticated
  using (((bucket_id = 'productos-imagenes'::text) AND ( SELECT has_role(ARRAY['admin'::text, 'manager'::text]) AS has_role)));
create policy "Equipo catálogo sube imágenes productos" on storage.objects as permissive for insert to authenticated
  with check (((bucket_id = 'productos-imagenes'::text) AND ( SELECT has_role(ARRAY['admin'::text, 'manager'::text]) AS has_role)));

reset check_function_bodies;
select pg_catalog.set_config('search_path', '"$user", public, extensions', false);
