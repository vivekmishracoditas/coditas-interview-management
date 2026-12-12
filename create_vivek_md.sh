#!/bin/bash

# File Creator Script for vivek.md
# Implementation following architecture plan with comprehensive error handling

set -euo pipefail

# Configuration
FILENAME="vivek.md"
TEMP_FILE="${FILENAME}.tmp"

# Error handling function
error_handler() {
    local exit_code=$1
    local message=$2
    echo "ERROR: ${message}" >&2
    exit ${exit_code}
}

# Validate working directory
validate_working_directory() {
    if [ ! -d "." ]; then
        error_handler 1 "Current working directory does not exist or is not accessible"
    fi
    
    if [ ! -w "." ]; then
        error_handler 2 "No write permissions on current directory"
    fi
}

# Validate filename format
validate_filename_format() {
    # Check for empty filename
    if [ -z "${FILENAME}" ]; then
        error_handler 3 "Filename is empty"
    fi
    
    # Check for special characters (basic validation)
    case "${FILENAME}" in
        *[\<\>:"/\\|?]*)
            error_handler 4 "Filename contains invalid characters"
            ;;
    esac
    
    # Check file extension
    if [[ ! "${FILENAME}" =~ \.md$ ]]; then
        error_handler 5 "Filename must have .md extension"
    fi
}

# Check for case-insensitive collision
check_case_insensitive_collision() {
    local existing_file=""
    
    # Check for exact match first
    if [ -f "${FILENAME}" ]; then
        existing_file="${FILENAME}"
    else
        # Check for case-insensitive matches on current filesystem
        for file in *; do
            if [[ -f "$file" && "${file,,}" == "${FILENAME,,}" ]]; then
                existing_file="$file"
                break
            fi
        done
    fi
    
    if [ ! -z "${existing_file}" ]; then
        echo "Warning: File '${existing_file}' already exists. Overwriting as per policy."
        rm -f "${existing_file}" || error_handler 6 "Failed to remove existing file '${existing_file}'"
    fi
}

# Check disk space (basic check)
check_disk_space() {
    local required_space=1  # 1KB minimum
    
    # Basic disk space check - try to create a small file to test space
    if ! touch "${TEMP_FILE}.space_test" 2>/dev/null; then
        error_handler 7 "Insufficient disk space available"
    fi
    rm -f "${TEMP_FILE}.space_test"
}

# Atomic file creation
atomic_file_creation() {
    # Create temporary file
    touch "${TEMP_FILE}" || error_handler 8 "Failed to create temporary file"
    
    # Verify temporary file was created
    if [ ! -f "${TEMP_FILE}" ]; then
        error_handler 9 "Temporary file creation verification failed"
    fi
    
    # Atomic rename operation
    mv "${TEMP_FILE}" "${FILENAME}" || error_handler 10 "Failed to rename temporary file to final filename"
}

# Main function
main() {
    echo "Creating file: ${FILENAME}"
    
    # Execute all validation and creation steps
    validate_working_directory
    validate_filename_format
    check_case_insensitive_collision
    check_disk_space
    atomic_file_creation
    
    # Verify final file exists and is empty
    if [ ! -f "${FILENAME}" ]; then
        error_handler 11 "File creation verification failed"
    fi
    
    if [ -s "${FILENAME}" ]; then
        error_handler 12 "File is not empty as required"
    fi
    
    local file_size=$(stat -f%z "${FILENAME}" 2>/dev/null || stat -c%s "${FILENAME}" 2>/dev/null || echo "0")
    if [ "${file_size}" != "0" ]; then
        error_handler 13 "File size verification failed"
    fi
    
    echo "Successfully created empty file: ${FILENAME}"
    exit 0
}

# Run main function with error handling
main "$@"