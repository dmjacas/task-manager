package domain

import (
	"strings"
	"unicode/utf8"
)

// ValidateUpdate validates a partial update. Nil fields are ignored; a
// provided title may not become empty.
func ValidateUpdate(title, description *string) error {
	errs := make([]FieldError, 0, 2)
	if title != nil {
		value := strings.TrimSpace(*title)
		if utf8.RuneCountInString(value) == 0 {
			errs = append(errs, FieldError{Field: "title", Message: "must not be empty"})
		} else if utf8.RuneCountInString(value) > TitleMaxLen {
			errs = append(errs, FieldError{Field: "title", Message: "must have at most 120 characters"})
		}
	}
	if description != nil && utf8.RuneCountInString(*description) > DescriptionMaxLen {
		errs = append(errs, FieldError{Field: "description", Message: "must have at most 1000 characters"})
	}
	if len(errs) > 0 {
		return &ValidationError{Fields: errs}
	}
	return nil
}
