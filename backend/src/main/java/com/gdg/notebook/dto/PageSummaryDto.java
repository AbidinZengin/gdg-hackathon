package com.gdg.notebook.dto;

import com.gdg.notebook.entity.Page;
import com.gdg.notebook.entity.PageBackground;
import com.gdg.notebook.entity.PageKind;

public record PageSummaryDto(long id, int pageNo, PageKind kind, PageBackground background, Integer pdfPageNo) {
    public static PageSummaryDto of(Page p) {
        return new PageSummaryDto(p.getId(), p.getPageNo(), p.getKind(), p.getBackground(), p.getPdfPageNo());
    }
}
