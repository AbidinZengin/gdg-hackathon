package com.gdg.notebook.persistence.repository;

import com.gdg.notebook.persistence.entity.Profile;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProfileRepository extends JpaRepository<Profile, Long> {
}
