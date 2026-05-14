package com.docutility.backend.repository;

import com.docutility.backend.entity.FileTask;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface FileTaskRepository extends JpaRepository<FileTask, String> {
    List<FileTask> findByUserIdOrderByCreatedAtDesc(Long userId);
}
