
package com.alertahuayco.backend.repository;

import com.alertahuayco.backend.entity.Alerta;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AlertaRepository extends JpaRepository<Alerta, Long> {
    List<Alerta> findByEstado(String estado);
}
