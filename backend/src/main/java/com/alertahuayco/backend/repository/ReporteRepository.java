
package com.alertahuayco.backend.repository;

import com.alertahuayco.backend.entity.Reporte;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface ReporteRepository extends JpaRepository<Reporte, Long> {
    List<Reporte> findByUsuarioId(UUID usuarioId);
}
